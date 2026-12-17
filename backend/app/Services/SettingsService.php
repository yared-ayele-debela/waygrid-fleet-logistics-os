<?php

namespace App\Services;

use App\Exceptions\DomainConflictException;
use App\Jobs\SyncIntegrationJob;
use App\Models\CompanySetting;
use App\Models\Integration;
use App\Models\User;
use App\Support\FleetCache;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;

class SettingsService
{
    public function __construct(
        private readonly FleetCache $cache,
    ) {}

    /**
     * Canonical catalog of supported third-party fleet & logistics integrations.
     *
     * @var array<int, array{provider: string, name: string, category: string, description: string, default_settings: array<string, mixed>}>
     */
    public const INTEGRATION_CATALOG = [
        [
            'provider' => 'samsara_eld',
            'name' => 'Samsara Telematics & ELD',
            'category' => 'GPS & HOS',
            'description' => 'Real-time OBD-II diagnostics, GPS telemetry, and automated HOS logs.',
            'default_settings' => ['sync_interval_minutes' => 15, 'organization_id' => ''],
        ],
        [
            'provider' => 'sap_tm',
            'name' => 'SAP S/4HANA TM',
            'category' => 'ERP & Billing',
            'description' => 'Two-way freight order synchronization, invoicing, and GL cost centers.',
            'default_settings' => ['sync_interval_minutes' => 30, 'organization_id' => ''],
        ],
        [
            'provider' => 'wex_fuel_cards',
            'name' => 'WEX & DKV Fuel Cards',
            'category' => 'Fuel & Tolls',
            'description' => 'Automatic fuel transaction ingestion with odometer anomaly detection.',
            'default_settings' => ['sync_interval_minutes' => 60, 'organization_id' => ''],
        ],
        [
            'provider' => 'customs_edi',
            'name' => 'EU ICS2 / US CBP EDI',
            'category' => 'Customs & Compliance',
            'description' => 'Automated cross-border manifest pre-filing and clearance status webhooks.',
            'default_settings' => ['sync_interval_minutes' => 30, 'organization_id' => ''],
        ],
        [
            'provider' => 'slack_webhooks',
            'name' => 'Slack Operations Webhooks',
            'category' => 'Alerts & Dispatch',
            'description' => 'Route critical delay, overload, and CDL expiry alerts to ops channels.',
            'default_settings' => ['channel' => '#fleet-ops', 'sync_interval_minutes' => 15],
        ],
    ];

    public function getCompanySettings(): CompanySetting
    {
        return $this->cache->remember(
            FleetCache::NS_SETTINGS,
            'company',
            fn (): CompanySetting => $this->loadOrCreateCompanySettings(),
        );
    }

    private function loadOrCreateCompanySettings(): CompanySetting
    {
        $existing = CompanySetting::query()->first();
        if ($existing) {
            return $existing;
        }

        return $this->cache->withoutInvalidation(fn (): CompanySetting => CompanySetting::firstOrCreate(
            ['id' => 1],
            [
                'company_name' => 'Haulora Logistics Group',
                'legal_entity' => 'Haulora International Freight B.V.',
                'tax_id' => 'NL862910442B01',
                'hq_address' => 'Maasvlakte Plaza 12, Rotterdam, NL',
                'timezone' => 'UTC',
                'currency' => 'USD',
                'distance_unit' => 'km',
                'weight_unit' => 'kg',
            ]
        ));
    }

    public function updateCompanySettings(array $data): CompanySetting
    {
        $settings = $this->loadOrCreateCompanySettings();
        $settings->update($data);
        $this->cache->invalidateSettings();

        return $settings->fresh();
    }

    /**
     * @return Collection<int, Integration>
     */
    public function listIntegrations(): Collection
    {
        return $this->cache->remember(
            FleetCache::NS_SETTINGS,
            'integrations',
            function (): Collection {
                $orderedProviders = $this->ensureIntegrationCatalog();

                $rows = Integration::query()
                    ->whereIn('provider', $orderedProviders)
                    ->get()
                    ->keyBy('provider');

                return collect($orderedProviders)
                    ->map(fn (string $provider): ?Integration => $rows->get($provider))
                    ->filter()
                    ->values();
            },
        );
    }

    /**
     * @return array<int, string>
     */
    private function ensureIntegrationCatalog(): array
    {
        $orderedProviders = array_column(self::INTEGRATION_CATALOG, 'provider');
        $existingProviders = Integration::query()
            ->whereIn('provider', $orderedProviders)
            ->pluck('provider')
            ->all();

        $missing = array_filter(
            self::INTEGRATION_CATALOG,
            static fn (array $entry): bool => ! in_array($entry['provider'], $existingProviders, true),
        );

        if ($missing !== []) {
            $this->cache->withoutInvalidation(function () use ($missing): void {
                foreach ($missing as $entry) {
                    Integration::firstOrCreate(
                        ['provider' => $entry['provider']],
                        [
                            'name' => $entry['name'],
                            'category' => $entry['category'],
                            'description' => $entry['description'],
                            'enabled' => false,
                            'settings' => $entry['default_settings'],
                        ],
                    );
                }
            });
        }

        return $orderedProviders;
    }

    public function findIntegrationByProvider(string $provider): Integration
    {
        $integration = Integration::query()
            ->where('provider', $provider)
            ->first();

        if (! $integration) {
            $this->ensureIntegrationCatalog();

            $integration = Integration::query()
                ->where('provider', $provider)
                ->firstOrFail();
        }

        return $integration;
    }

    /**
     * Persist webhook/API endpoint, non-secret settings, and encrypted credentials.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateIntegration(string $provider, array $data, User $actor): Integration
    {
        $integration = $this->findIntegrationByProvider($provider);
        $credentials = is_array($integration->credentials) ? $integration->credentials : [];

        if (! empty($data['clear_api_key'])) {
            unset($credentials['api_key']);
        } elseif (isset($data['api_key']) && is_string($data['api_key']) && trim($data['api_key']) !== '') {
            $credentials['api_key'] = trim($data['api_key']);
        }

        if (! empty($data['clear_webhook_secret'])) {
            unset($credentials['webhook_secret']);
        } elseif (isset($data['webhook_secret']) && is_string($data['webhook_secret']) && trim($data['webhook_secret']) !== '') {
            $credentials['webhook_secret'] = trim($data['webhook_secret']);
        }

        $nextEndpoint = array_key_exists('endpoint_url', $data)
            ? ($data['endpoint_url'] !== null ? trim((string) $data['endpoint_url']) : null)
            : $integration->endpoint_url;
        if ($nextEndpoint === '') {
            $nextEndpoint = null;
        }

        $nextEnabled = array_key_exists('enabled', $data)
            ? (bool) $data['enabled']
            : (bool) $integration->enabled;

        if ($nextEnabled && empty($nextEndpoint)) {
            throw new DomainConflictException(
                message: 'An API or webhook endpoint URL is required to enable this integration.',
                errors: ['endpoint_url' => ['Provide a valid https:// endpoint URL before enabling this integration.']],
                statusCode: 422,
                errorCode: 'INTEGRATION_ENDPOINT_REQUIRED',
            );
        }

        $mergedSettings = array_merge(
            is_array($integration->settings) ? $integration->settings : [],
            is_array($data['settings'] ?? null) ? $data['settings'] : [],
        );

        $integration->update([
            'enabled' => $nextEnabled,
            'endpoint_url' => $nextEndpoint,
            'credentials' => $credentials !== [] ? $credentials : null,
            'settings' => $mergedSettings,
        ]);

        // Mirror enabled flag in company_settings.integrations for backwards compatibility
        $company = $this->loadOrCreateCompanySettings();
        $legacyMap = is_array($company->integrations) ? $company->integrations : [];
        $legacyMap[$provider] = $nextEnabled;
        $company->update(['integrations' => $legacyMap]);
        $this->cache->invalidateSettings();

        activity('integrations')
            ->causedBy($actor)
            ->performedOn($integration)
            ->withProperties([
                'provider' => $provider,
                'enabled' => $nextEnabled,
                'has_endpoint' => (bool) $nextEndpoint,
            ])
            ->log("Updated {$integration->name} integration settings");

        return $integration->fresh();
    }

    public function triggerIntegrationSync(string $provider, User $actor): Integration
    {
        $integration = $this->findIntegrationByProvider($provider);

        if (! $integration->enabled || empty($integration->endpoint_url)) {
            throw new DomainConflictException(
                message: 'Enable this integration and configure an endpoint URL before running a sync.',
                errors: ['endpoint_url' => ['Integration must be enabled with a valid endpoint URL before syncing.']],
                statusCode: 422,
                errorCode: 'INTEGRATION_NOT_CONFIGURED',
            );
        }

        $integration->update([
            'last_sync_status' => 'queued',
            'last_sync_message' => 'Sync job queued for background execution.',
        ]);

        SyncIntegrationJob::dispatch($integration->id, $actor->id);

        return $integration->fresh();
    }

    public function createUser(array $data): User
    {
        $user = User::create([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'password' => Hash::make($data['password']),
            'role' => $data['role'],
            'avatar' => $data['avatar'] ?? null,
            'locale' => $data['locale'] ?? 'en',
        ]);

        $user->syncRoles([$data['role']]);

        return $user->load('roles', 'permissions');
    }

    public function updateUser(User $user, array $data): User
    {
        if (isset($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        }
        if (isset($data['email'])) {
            $data['email'] = strtolower($data['email']);
        }

        $user->update($data);

        if (isset($data['role'])) {
            $user->syncRoles([$data['role']]);
        }

        return $user->fresh()->load('roles', 'permissions');
    }

    public function updateUserRole(User $user, string $role, User $actor): User
    {
        $user->update(['role' => $role]);
        $user->syncRoles([$role]);

        activity('users')
            ->causedBy($actor)
            ->performedOn($user)
            ->withProperties(['role' => $role])
            ->log("Updated role for {$user->email} to {$role}");

        return $user->fresh()->load('roles', 'permissions');
    }
}
