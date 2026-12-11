<?php

use App\Enums\ShipmentStatus;
use App\Enums\UserRole;
use App\Mail\ShipmentMilestoneMail;
use App\Models\Driver;
use App\Models\Location;
use App\Models\ShipmentNotificationLog;
use App\Models\ShipmentTrackingLink;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleLatestPosition;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\Client\Request as HttpClientRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('serves tokenized public tracking portal without login with live GPS, ETA, stops, and link rotation/revocation', function (): void {
    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    $driverUser = User::factory()->withRole(UserRole::Driver)->create(['name' => 'Elena Rostova']);
    $driver = Driver::factory()->create(['user_id' => $driverUser->id]);
    $vehicle = Vehicle::factory()->create(['plate' => 'NL-777-HL', 'make' => 'Volvo', 'model' => 'FH16']);

    VehicleLatestPosition::create([
        'vehicle_id' => $vehicle->id,
        'lat' => 52.1000,
        'lng' => 8.5000,
        'speed' => 82.5,
        'heading' => 92.0,
        'recorded_at' => now()->subMinute(),
    ]);

    $origin = Location::factory()->create([
        'region' => 'EU',
        'city' => 'Rotterdam',
        'country' => 'NL',
        'lat' => 51.9244,
        'lng' => 4.4777,
    ]);
    $destination = Location::factory()->create([
        'region' => 'EU',
        'city' => 'Berlin',
        'country' => 'DE',
        'lat' => 52.5200,
        'lng' => 13.4050,
    ]);

    Sanctum::actingAs($dispatcher);

    $created = $this->postJson('/api/v1/shipments', [
        'origin_id' => $origin->id,
        'destination_id' => $destination->id,
        'customer_name' => 'Nordic MedTech GmbH',
        'vehicle_id' => $vehicle->id,
        'driver_id' => $driver->id,
        'scheduled_start' => now()->subHours(3)->toIso8601String(),
        'scheduled_end' => now()->addHours(6)->toIso8601String(),
        'distance_km' => 650,
        'revenue' => 9875.50,
        'freight_units' => [
            [
                'description' => 'Biotech Thermal Pallets',
                'weight_kg' => 1600,
                'pallets' => 3,
                'route_code' => 'RTM-BER',
                'temperature_controlled' => true,
                'fragile' => true,
            ],
        ],
    ])->assertCreated();

    $shipmentId = $created->json('data.id');
    $token = $created->json('data.tracking_link.token');

    expect($token)->toBeString()->not->toBeEmpty();

    // Move to in_transit so pickup stop completes and live telemetry is active
    $this->patchJson("/api/v1/shipments/{$shipmentId}/status", [
        'status' => ShipmentStatus::InTransit->value,
        'progress_percent' => 52,
    ])->assertOk();

    // Add an intermediate customs stop
    $this->postJson("/api/v1/shipments/{$shipmentId}/stops", [
        'sequence' => 2,
        'type' => 'customs',
        'name' => 'Bad Bentheim Border Clearance',
        'city' => 'Bad Bentheim',
        'country' => 'DE',
        'status' => 'approaching',
    ])->assertCreated();

    // Clear authentication to simulate unauthenticated external customer
    $this->app['auth']->forgetGuards();

    $publicRes = $this->getJson("/api/v1/public/track/{$token}")
        ->assertOk()
        ->assertJsonPath('data.shipment.customer_name', 'Nordic MedTech GmbH')
        ->assertJsonPath('data.shipment.status', 'in_transit')
        ->assertJsonPath('data.shipment.vehicle.plate', 'NL-777-HL')
        ->assertJsonPath('data.shipment.driver_display_name', 'Elena R.')
        ->assertJsonPath('data.live_location.speed_kmh', 82.5)
        ->assertJsonPath('data.live_location.is_live', true)
        ->assertJsonCount(3, 'data.stops')
        ->assertJsonCount(1, 'data.freight_units');

    // Sensitive internal fields must never be leaked on public payload
    expect($publicRes->json('data.shipment'))->not->toHaveKey('revenue')
        ->and($publicRes->json('data.shipment'))->not->toHaveKey('dispatcher_id')
        ->and($publicRes->json('data.shipment.eta'))->not->toBeNull()
        ->and($publicRes->json('data.documents.bol_pdf_url'))->not->toBeNull();

    // View count incremented
    $link = ShipmentTrackingLink::where('token', $token)->firstOrFail();
    expect($link->view_count)->toBe(1)
        ->and($link->last_viewed_at)->not->toBeNull();

    // Rotate token -> old token returns 410 TRACKING_LINK_REVOKED, new token succeeds
    Sanctum::actingAs($dispatcher);
    $rotated = $this->postJson("/api/v1/shipments/{$shipmentId}/tracking-link", [
        'rotate' => true,
    ])->assertCreated();

    $newToken = $rotated->json('data.token');
    expect($newToken)->not->toBe($token);

    $this->app['auth']->forgetGuards();

    $this->getJson("/api/v1/public/track/{$token}")
        ->assertStatus(410)
        ->assertJsonPath('code', 'TRACKING_LINK_REVOKED');

    $this->getJson("/api/v1/public/track/{$newToken}")
        ->assertOk();

    // Unknown token returns 404
    $this->getJson('/api/v1/public/track/nonexistent-token-12345')
        ->assertNotFound()
        ->assertJsonPath('code', 'TRACKING_LINK_NOT_FOUND');

    // Expired token returns 410
    ShipmentTrackingLink::where('token', $newToken)->update(['expires_at' => now()->subMinute()]);
    $this->getJson("/api/v1/public/track/{$newToken}")
        ->assertStatus(410)
        ->assertJsonPath('code', 'TRACKING_LINK_EXPIRED');
});

it('allows unauthenticated BOL and POD downloads and enforces document visibility controls', function (): void {
    Storage::fake('public');

    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    Sanctum::actingAs($dispatcher);

    $origin = Location::factory()->create(['region' => 'US', 'city' => 'Chicago']);
    $destination = Location::factory()->create(['region' => 'US', 'city' => 'Dallas']);

    $created = $this->postJson('/api/v1/shipments', [
        'origin_id' => $origin->id,
        'destination_id' => $destination->id,
        'customer_name' => 'Vanguard Supply',
        'scheduled_start' => now()->subHours(2)->toIso8601String(),
        'scheduled_end' => now()->addHours(10)->toIso8601String(),
    ])->assertCreated();

    $shipmentId = $created->json('data.id');
    $token = $created->json('data.tracking_link.token');

    // Upload an internal Invoice (should NOT be exposed publicly) and a Packing List (should be exposed)
    $invoiceDoc = $this->post("/api/v1/shipments/{$shipmentId}/documents", [
        'name' => 'internal-invoice.pdf',
        'type' => 'Invoice',
        'file' => UploadedFile::fake()->create('internal-invoice.pdf', 32, 'application/pdf'),
    ], ['Accept' => 'application/json'])->assertCreated();

    $packingDoc = $this->post("/api/v1/shipments/{$shipmentId}/documents", [
        'name' => 'packing-list.pdf',
        'type' => 'Packing List',
        'file' => UploadedFile::fake()->create('packing-list.pdf', 40, 'application/pdf'),
    ], ['Accept' => 'application/json'])->assertCreated();

    $invoicePublicId = $invoiceDoc->json('data.public_id');
    $packingPublicId = $packingDoc->json('data.public_id');

    $this->app['auth']->forgetGuards();

    // Generated BOL PDF works without login even before uploading a BOL file
    $bolRes = $this->get("/api/v1/public/track/{$token}/documents/bol")
        ->assertOk()
        ->assertHeader('content-type', 'application/pdf');
    expect(substr($bolRes->getContent(), 0, 4))->toBe('%PDF');

    // POD not available yet before delivery
    $this->getJson("/api/v1/public/track/{$token}/documents/pod")
        ->assertNotFound()
        ->assertJsonPath('code', 'POD_NOT_AVAILABLE');

    // Packing list downloadable without login; Invoice is blocked
    $this->get("/api/v1/public/track/{$token}/documents/{$packingPublicId}")
        ->assertOk();
    $this->getJson("/api/v1/public/track/{$token}/documents/{$invoicePublicId}")
        ->assertNotFound();

    // Record Proof of Delivery with signature & photo
    Sanctum::actingAs($dispatcher);
    $this->post("/api/v1/shipments/{$shipmentId}/proof-of-delivery", [
        'signed_by' => 'Dock Supervisor Alvarez',
        'notes' => 'All pallets received intact.',
        'signature' => UploadedFile::fake()->image('sig.png', 200, 80),
        'photo' => UploadedFile::fake()->image('dock.jpg', 300, 200),
    ], ['Accept' => 'application/json'])->assertCreated();

    $this->app['auth']->forgetGuards();

    // Generated e-POD PDF + signature + photo now accessible without login
    $podRes = $this->get("/api/v1/public/track/{$token}/documents/pod")
        ->assertOk()
        ->assertHeader('content-type', 'application/pdf');
    expect(substr($podRes->getContent(), 0, 4))->toBe('%PDF');

    $this->get("/api/v1/public/track/{$token}/pod/signature")->assertOk();
    $this->get("/api/v1/public/track/{$token}/pod/photo")->assertOk();

    // Disable public document downloads -> 403
    Sanctum::actingAs($dispatcher);
    $this->patchJson("/api/v1/shipments/{$shipmentId}/tracking-link", [
        'allow_documents' => false,
    ])->assertOk();

    $this->app['auth']->forgetGuards();
    $this->getJson("/api/v1/public/track/{$token}/documents/bol")
        ->assertForbidden()
        ->assertJsonPath('code', 'DOCUMENTS_DISABLED');
});

it('dispatches automated email, SMS, and HMAC-signed webhook updates on pickup, delay, and delivery', function (): void {
    Mail::fake();
    Http::fake([
        'https://erp.customer.example/webhooks/freight' => Http::response(['received' => true], 200),
    ]);

    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    Sanctum::actingAs($dispatcher);

    $origin = Location::factory()->create(['region' => 'US', 'city' => 'Atlanta']);
    $destination = Location::factory()->create(['region' => 'US', 'city' => 'Miami']);

    $created = $this->postJson('/api/v1/shipments', [
        'origin_id' => $origin->id,
        'destination_id' => $destination->id,
        'customer_name' => 'Helios Solar Systems',
        'status' => ShipmentStatus::Scheduled->value,
        'scheduled_start' => now()->addHour()->toIso8601String(),
        'scheduled_end' => now()->addHours(12)->toIso8601String(),
    ])->assertCreated();

    $shipmentId = $created->json('data.id');
    $token = $created->json('data.tracking_link.token');

    // Public customer self-subscribes for Email and SMS alerts (webhook rejected publicly)
    $this->app['auth']->forgetGuards();

    $this->postJson("/api/v1/public/track/{$token}/subscribe", [
        'channel' => 'email',
        'recipient' => 'receiving@helios.example.com',
        'recipient_name' => 'Helios Receiving',
        'events' => ['pickup', 'delay', 'delivery'],
    ])->assertCreated();

    $this->postJson("/api/v1/public/track/{$token}/subscribe", [
        'channel' => 'sms',
        'recipient' => '+1 555 019 4400',
        'events' => ['pickup', 'delay', 'delivery'],
    ])->assertCreated();

    $this->postJson("/api/v1/public/track/{$token}/subscribe", [
        'channel' => 'webhook',
        'recipient' => 'https://attacker.example/hook',
        'events' => ['pickup'],
    ])->assertUnprocessable();

    // Dispatcher registers an HMAC-signed webhook subscription
    Sanctum::actingAs($dispatcher);

    $webhookSecret = 'whsec_test_secret_12345';
    $webhookSub = $this->postJson("/api/v1/shipments/{$shipmentId}/notifications", [
        'channel' => 'webhook',
        'recipient' => 'https://erp.customer.example/webhooks/freight',
        'recipient_name' => 'Helios ERP',
        'webhook_secret' => $webhookSecret,
        'events' => ['pickup', 'delay', 'delivery'],
    ])->assertCreated()
        ->assertJsonPath('data.has_webhook_secret', true);

    // 1. Trigger PICKUP (scheduled -> in_transit)
    $this->patchJson("/api/v1/shipments/{$shipmentId}/status", [
        'status' => ShipmentStatus::InTransit->value,
    ])->assertOk();

    // 2. Trigger DELAY (in_transit -> delayed)
    $this->patchJson("/api/v1/shipments/{$shipmentId}/status", [
        'status' => ShipmentStatus::Delayed->value,
        'note' => 'Highway I-75 closure reported.',
    ])->assertOk();

    // 3. Trigger DELIVERY (recordProofOfDelivery)
    $this->postJson("/api/v1/shipments/{$shipmentId}/proof-of-delivery", [
        'signed_by' => 'Warehouse Lead Cruz',
    ])->assertCreated();

    // Assert Email sent 3 times (pickup, delay, delivery)
    Mail::assertSent(ShipmentMilestoneMail::class, 3);
    Mail::assertSent(ShipmentMilestoneMail::class, fn (ShipmentMilestoneMail $mail) => $mail->payload['milestone'] === 'pickup');
    Mail::assertSent(ShipmentMilestoneMail::class, fn (ShipmentMilestoneMail $mail) => $mail->payload['milestone'] === 'delay');
    Mail::assertSent(ShipmentMilestoneMail::class, fn (ShipmentMilestoneMail $mail) => $mail->payload['milestone'] === 'delivery');

    // Assert Webhook received 3 signed POSTs with valid HMAC-SHA256 signatures
    Http::assertSentCount(3);
    Http::assertSent(function (HttpClientRequest $request) use ($webhookSecret): bool {
        $timestamp = $request->header('X-Haulora-Timestamp')[0] ?? '';
        $sigHeader = $request->header('X-Haulora-Signature')[0] ?? '';
        $expected = 'sha256='.hash_hmac('sha256', "{$timestamp}.{$request->body()}", $webhookSecret);

        return $request->url() === 'https://erp.customer.example/webhooks/freight'
            && $sigHeader === $expected
            && in_array($request->header('X-Haulora-Event')[0] ?? '', [
                'shipment.pickup',
                'shipment.delay',
                'shipment.delivery',
            ], true);
    });

    // Assert 9 audit logs recorded (3 channels x 3 milestones), all marked 'sent'
    $logs = ShipmentNotificationLog::where('shipment_id', $shipmentId)->get();
    expect($logs)->toHaveCount(9)
        ->and($logs->every(fn (ShipmentNotificationLog $l) => $l->status === 'sent'))->toBeTrue();

    // Dispatcher can also trigger an immediate test notification
    $webhookSubId = $webhookSub->json('data.id');
    $this->postJson("/api/v1/shipments/{$shipmentId}/notifications/{$webhookSubId}/test")
        ->assertOk()
        ->assertJsonPath('data.event', 'test')
        ->assertJsonPath('data.status', 'sent')
        ->assertJsonPath('data.response_code', 200);

    // Tracking portal overview returns link, stops, subscriptions, and logs
    $this->getJson("/api/v1/shipments/{$shipmentId}/tracking-portal")
        ->assertOk()
        ->assertJsonCount(3, 'data.subscriptions')
        ->assertJsonCount(10, 'data.notification_logs');

    // Global Customer Portals list & shipments list include active tracking links + alert summary
    $this->getJson('/api/v1/tracking-portals')
        ->assertOk()
        ->assertJsonPath('data.summary.active_links', 1)
        ->assertJsonPath('data.summary.notifications_sent', 10)
        ->assertJsonCount(1, 'data.portals')
        ->assertJsonCount(10, 'data.recent_logs');

    $this->getJson('/api/v1/shipments')
        ->assertOk()
        ->assertJsonPath('data.0.tracking_link.token', $token);
});
