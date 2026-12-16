<?php

namespace App\Jobs;

use App\Models\Alert;
use App\Models\FuelLog;
use App\Models\Integration;
use App\Models\Shipment;
use App\Models\Vehicle;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use Throwable;

class SyncIntegrationJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $tries = 3;

    /**
     * @var array<int, int>
     */
    public array $backoff = [15, 60, 180];

    public function __construct(
        public readonly int $integrationId,
        public readonly ?int $triggeredByUserId = null,
    ) {}

    public function handle(): void
    {
        $integration = Integration::find($this->integrationId);
        if (! $integration) {
            return;
        }

        if (! $integration->enabled || empty($integration->endpoint_url)) {
            $integration->update([
                'last_sync_status' => 'failed',
                'last_sync_message' => 'Integration must be enabled with a valid endpoint URL before syncing.',
            ]);

            return;
        }

        $integration->update([
            'last_sync_status' => 'syncing',
            'last_sync_message' => 'Syncing data with remote endpoint...',
        ]);

        [$payload, $recordCount] = $this->buildPayload($integration);
        $credentials = is_array($integration->credentials) ? $integration->credentials : [];
        $apiKey = isset($credentials['api_key']) && is_string($credentials['api_key']) ? $credentials['api_key'] : '';
        $webhookSecret = isset($credentials['webhook_secret']) && is_string($credentials['webhook_secret']) ? $credentials['webhook_secret'] : '';

        $body = json_encode($payload, JSON_UNESCAPED_SLASHES) ?: '{}';
        $headers = [
            'Content-Type' => 'application/json',
            'User-Agent' => 'Waygrid-Integration-Sync/1.0',
            'X-Waygrid-Provider' => $integration->provider,
        ];

        if ($apiKey !== '') {
            $headers['Authorization'] = 'Bearer '.$apiKey;
        }

        if ($webhookSecret !== '') {
            $headers['X-Waygrid-Signature'] = 'sha256='.hash_hmac('sha256', $body, $webhookSecret);
        }

        try {
            $timeout = (int) config('haulora.notifications.webhook_timeout_seconds', 10);
            $response = Http::timeout($timeout)
                ->withHeaders($headers)
                ->withBody($body, 'application/json')
                ->post($integration->endpoint_url);

            if ($response->successful()) {
                $integration->update([
                    'last_synced_at' => now(),
                    'last_sync_status' => 'success',
                    'last_sync_records' => $recordCount,
                    'last_sync_message' => sprintf(
                        'Synced %d %s (HTTP %d).',
                        $recordCount,
                        $recordCount === 1 ? 'record' : 'records',
                        $response->status(),
                    ),
                ]);

                activity('integrations')
                    ->performedOn($integration)
                    ->withProperties([
                        'provider' => $integration->provider,
                        'records' => $recordCount,
                        'http_status' => $response->status(),
                        'triggered_by' => $this->triggeredByUserId,
                    ])
                    ->log("Synced {$integration->name} ({$recordCount} records)");
            } else {
                $integration->update([
                    'last_synced_at' => now(),
                    'last_sync_status' => 'failed',
                    'last_sync_message' => sprintf(
                        'Remote endpoint responded with HTTP %d.',
                        $response->status(),
                    ),
                ]);
            }
        } catch (Throwable $e) {
            $integration->update([
                'last_synced_at' => now(),
                'last_sync_status' => 'failed',
                'last_sync_message' => 'Sync request failed: '.mb_substr($e->getMessage(), 0, 240),
            ]);
        }
    }

    /**
     * @return array{0: array<string, mixed>, 1: int}
     */
    private function buildPayload(Integration $integration): array
    {
        $timestamp = now()->toIso8601String();
        $settings = is_array($integration->settings) ? $integration->settings : [];

        return match ($integration->provider) {
            'samsara_eld' => (function () use ($timestamp, $settings): array {
                $vehicles = Vehicle::with('latestPosition')->limit(50)->get();
                $items = $vehicles->map(fn (Vehicle $v): array => [
                    'plate' => $v->plate,
                    'vin' => $v->vin,
                    'status' => $v->status?->value ?? $v->status,
                    'odometer_km' => $v->odometer_km,
                    'lat' => $v->latestPosition?->lat,
                    'lng' => $v->latestPosition?->lng,
                ])->all();

                return [[
                    'event' => 'telemetry.sync',
                    'organization_id' => $settings['organization_id'] ?? null,
                    'synced_at' => $timestamp,
                    'vehicles' => $items,
                ], count($items)];
            })(),
            'sap_tm' => (function () use ($timestamp, $settings): array {
                $shipments = Shipment::with(['origin', 'destination'])->latest('updated_at')->limit(50)->get();
                $items = $shipments->map(fn (Shipment $s): array => [
                    'reference' => $s->reference,
                    'customer' => $s->customer_name,
                    'status' => $s->status?->value ?? $s->status,
                    'revenue' => $s->revenue,
                    'origin' => $s->origin?->city,
                    'destination' => $s->destination?->city,
                ])->all();

                return [[
                    'event' => 'freight_orders.sync',
                    'organization_id' => $settings['organization_id'] ?? null,
                    'synced_at' => $timestamp,
                    'shipments' => $items,
                ], count($items)];
            })(),
            'wex_fuel_cards' => (function () use ($timestamp, $settings): array {
                $logs = FuelLog::with('vehicle')->latest('filled_at')->limit(50)->get();
                $items = $logs->map(fn (FuelLog $l): array => [
                    'vehicle_plate' => $l->vehicle?->plate,
                    'station' => $l->station,
                    'liters' => $l->liters,
                    'cost' => $l->cost,
                    'is_anomaly' => (bool) $l->is_anomaly,
                    'filled_at' => $l->filled_at?->toIso8601String(),
                ])->all();

                return [[
                    'event' => 'fuel_transactions.sync',
                    'organization_id' => $settings['organization_id'] ?? null,
                    'synced_at' => $timestamp,
                    'fuel_logs' => $items,
                ], count($items)];
            })(),
            'customs_edi' => (function () use ($timestamp, $settings): array {
                $shipments = Shipment::with(['origin', 'destination'])
                    ->whereIn('status', ['scheduled', 'loading', 'in_transit'])
                    ->limit(50)
                    ->get();
                $items = $shipments->map(fn (Shipment $s): array => [
                    'reference' => $s->reference,
                    'origin_country' => $s->origin?->country,
                    'destination_country' => $s->destination?->country,
                    'status' => $s->status?->value ?? $s->status,
                ])->all();

                return [[
                    'event' => 'customs_manifests.sync',
                    'organization_id' => $settings['organization_id'] ?? null,
                    'synced_at' => $timestamp,
                    'manifests' => $items,
                ], count($items)];
            })(),
            'slack_webhooks' => (function () use ($timestamp, $settings): array {
                $alerts = Alert::query()->unresolved()->latest('created_at')->limit(10)->get();
                $summaryLines = $alerts->map(fn (Alert $a): string => sprintf(
                    '[%s] %s',
                    strtoupper((string) ($a->severity?->value ?? $a->severity)),
                    $a->message,
                ))->all();

                return [[
                    'channel' => $settings['channel'] ?? '#fleet-ops',
                    'text' => $summaryLines !== []
                        ? "Waygrid Operations Digest ({$timestamp}):\n".implode("\n", $summaryLines)
                        : "Waygrid Operations Digest ({$timestamp}): All fleet compliance & dispatch checks are clear.",
                ], max(1, count($summaryLines))];
            })(),
            default => [[
                'event' => 'integration.sync',
                'provider' => $integration->provider,
                'synced_at' => $timestamp,
            ], 1],
        };
    }
}
