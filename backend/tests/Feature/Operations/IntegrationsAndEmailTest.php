<?php

use App\Enums\UserRole;
use App\Jobs\SendDispatchNotificationJob;
use App\Mail\ComplianceReminderMail;
use App\Mail\DispatchAssignedMail;
use App\Models\DispatchAssignment;
use App\Models\Driver;
use App\Models\Integration;
use App\Models\Shipment;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleDocument;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('encrypts third-party integration credentials at rest, masks API responses, and runs signed sync jobs', function (): void {
    Http::fake([
        'https://hooks.samsara.test/*' => Http::response(['ok' => true], 200),
    ]);

    $admin = User::factory()->withRole(UserRole::Admin)->create();
    Sanctum::actingAs($admin);

    // 1. Listing integrations auto-seeds all 5 supported providers
    $this->getJson('/api/v1/integrations')
        ->assertOk()
        ->assertJsonCount(5, 'data');

    // 2. Enabling without an endpoint URL returns 422
    $this->putJson('/api/v1/integrations/samsara_eld', [
        'enabled' => true,
    ])->assertStatus(422)
        ->assertJsonPath('code', 'INTEGRATION_ENDPOINT_REQUIRED');

    // 3. Configure endpoint + API key + webhook signing secret
    $apiKey = 'samsara_live_token_9876543210';
    $webhookSecret = 'whsec_haulora_secret_4321';

    $this->putJson('/api/v1/integrations/samsara_eld', [
        'enabled' => true,
        'endpoint_url' => 'https://hooks.samsara.test/fleet-sync',
        'api_key' => $apiKey,
        'webhook_secret' => $webhookSecret,
        'settings' => [
            'organization_id' => 'ORG-EU-42',
            'sync_interval_minutes' => 15,
        ],
    ])->assertOk()
        ->assertJsonPath('data.enabled', true)
        ->assertJsonPath('data.has_api_key', true)
        ->assertJsonPath('data.api_key_hint', '••••3210')
        ->assertJsonPath('data.has_webhook_secret', true)
        ->assertJsonPath('data.webhook_secret_hint', '••••4321')
        ->assertJsonMissingPath('data.credentials');

    // 4. Verify database column is encrypted at rest (no plaintext secrets stored)
    $rawColumn = (string) DB::table('integrations')
        ->where('provider', 'samsara_eld')
        ->value('credentials');

    expect($rawColumn)->not->toContain($apiKey)
        ->and($rawColumn)->not->toContain($webhookSecret);

    $model = Integration::where('provider', 'samsara_eld')->firstOrFail();
    expect($model->credentials['api_key'])->toBe($apiKey)
        ->and($model->credentials['webhook_secret'])->toBe($webhookSecret);

    // 5. Updating settings without resending secrets preserves existing encrypted credentials
    $this->putJson('/api/v1/integrations/samsara_eld', [
        'enabled' => true,
        'settings' => ['sync_interval_minutes' => 30],
    ])->assertOk()
        ->assertJsonPath('data.has_api_key', true)
        ->assertJsonPath('data.api_key_hint', '••••3210');

    // 6. Trigger sync job (sync queue executes inline during tests) and verify signed outbound request
    Vehicle::factory()->count(2)->create();

    $this->postJson('/api/v1/integrations/samsara_eld/sync')
        ->assertOk()
        ->assertJsonPath('data.last_sync_status', 'success')
        ->assertJsonPath('data.last_sync_records', 2);

    Http::assertSent(function (HttpClientRequest $request) use ($apiKey, $webhookSecret): bool {
        $expectedSig = 'sha256='.hash_hmac('sha256', $request->body(), $webhookSecret);

        return $request->url() === 'https://hooks.samsara.test/fleet-sync'
            && $request->hasHeader('Authorization', 'Bearer '.$apiKey)
            && $request->hasHeader('X-Waygrid-Signature', $expectedSig)
            && $request->hasHeader('X-Waygrid-Provider', 'samsara_eld');
    });
});

it('sends real DispatchAssignedMail and queues ComplianceReminderMail digests', function (): void {
    Mail::fake();

    $admin = User::factory()->withRole(UserRole::Admin)->create(['email' => 'ops-admin@waygrid.test']);
    $driverUser = User::factory()->withRole(UserRole::Driver)->create(['email' => 'driver-alerts@waygrid.test']);
    $driver = Driver::factory()->create(['user_id' => $driverUser->id]);
    $vehicle = Vehicle::factory()->create();
    $shipment = Shipment::factory()->create([
        'vehicle_id' => $vehicle->id,
        'driver_id' => $driver->id,
    ]);

    $assignment = DispatchAssignment::create([
        'shipment_id' => $shipment->id,
        'vehicle_id' => $vehicle->id,
        'driver_id' => $driver->id,
        'status' => 'assigned',
    ]);

    SendDispatchNotificationJob::dispatchSync($assignment, 'assigned');

    Mail::assertSent(DispatchAssignedMail::class, function (DispatchAssignedMail $mail): bool {
        return $mail->hasTo('driver-alerts@waygrid.test');
    });

    VehicleDocument::create([
        'vehicle_id' => $vehicle->id,
        'type' => 'Insurance',
        'name' => 'EU Commercial Policy',
        'file_path' => 'documents/test.pdf',
        'expires_at' => now()->addDays(5)->toDateString(),
    ]);

    $this->artisan('haulora:run-compliance-checks')->assertSuccessful();

    Mail::assertQueued(ComplianceReminderMail::class, function (ComplianceReminderMail $mail) use ($admin): bool {
        return $mail->hasTo($admin->email) && count($mail->alerts) >= 1;
    });
});
