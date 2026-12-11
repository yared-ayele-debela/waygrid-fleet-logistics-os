<?php

use App\Enums\ShipmentStatus;
use App\Enums\UserRole;
use App\Events\ShipmentStatusChanged;
use App\Models\Location;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('executes full shipment lifecycle with status validation, broadcasts, timeline, and POD', function (): void {
    Event::fake([ShipmentStatusChanged::class]);

    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    Sanctum::actingAs($dispatcher);

    $origin = Location::factory()->create(['region' => 'US', 'city' => 'Chicago']);
    $destination = Location::factory()->create(['region' => 'US', 'city' => 'Dallas']);

    $created = $this->postJson('/api/v1/shipments', [
        'origin_id' => $origin->id,
        'destination_id' => $destination->id,
        'customer_name' => 'Vanguard Supply',
        'scheduled_start' => now()->addHours(2)->toIso8601String(),
        'scheduled_end' => now()->addHours(18)->toIso8601String(),
        'distance_km' => 1485,
        'revenue' => 4200,
        'freight_units' => [
            [
                'description' => 'Biotech Thermal Pallets',
                'weight_kg' => 1450,
                'pallets' => 2,
                'route_code' => 'CHI-DAL',
                'temperature_controlled' => true,
            ],
        ],
    ])->assertCreated()
        ->assertJsonPath('data.status', 'queued')
        ->assertJsonCount(1, 'data.freight_units');

    $shipmentPublicId = $created->json('data.public_id');

    // Invalid jump queued -> delivered must return 422
    $this->patchJson("/api/v1/shipments/{$shipmentPublicId}/status", [
        'status' => ShipmentStatus::Delivered->value,
    ])->assertUnprocessable()
        ->assertJsonPath('code', 'INVALID_STATUS_TRANSITION');

    // Valid transition queued -> scheduled -> in_transit
    $this->patchJson("/api/v1/shipments/{$shipmentPublicId}/status", [
        'status' => ShipmentStatus::Scheduled->value,
    ])->assertOk()->assertJsonPath('data.status', 'scheduled');

    $this->patchJson("/api/v1/shipments/{$shipmentPublicId}/status", [
        'status' => ShipmentStatus::InTransit->value,
        'progress_percent' => 45,
    ])->assertOk()->assertJsonPath('data.progress_percent', 45);

    Event::assertDispatched(ShipmentStatusChanged::class, 2);

    // Record Proof of Delivery -> automatically marks delivered at 100%
    $this->postJson("/api/v1/shipments/{$shipmentPublicId}/proof-of-delivery", [
        'signed_by' => 'Dock Manager Reyes',
        'notes' => 'Delivered intact.',
    ])->assertCreated()
        ->assertJsonPath('data.signed_by', 'Dock Manager Reyes');

    $this->getJson("/api/v1/shipments/{$shipmentPublicId}")
        ->assertOk()
        ->assertJsonPath('data.status', 'delivered')
        ->assertJsonPath('data.progress_percent', 100);

    $this->getJson("/api/v1/shipments/{$shipmentPublicId}/timeline")
        ->assertOk()
        ->assertJsonStructure(['data' => [['event', 'description', 'actor', 'occurred_at']]]);

    // Global freight units endpoint filters by route_code and unassigned
    $this->getJson('/api/v1/freight-units?filter[route_code]=CHI-DAL&filter[unassigned]=true')
        ->assertOk()
        ->assertJsonCount(1, 'data');
});

it('returns dashboard KPIs, status breakdown, weekly shipments, activity, and alerts', function (): void {
    $this->seed(DatabaseSeeder::class);
    $admin = User::where('email', 'admin@haulora.io')->firstOrFail();
    Sanctum::actingAs($admin);

    $this->getJson('/api/v1/dashboard/kpis')
        ->assertOk()
        ->assertJsonStructure([
            'data' => [
                'active_trucks' => ['value', 'total', 'trend_percent'],
                'on_time_rate' => ['value', 'trend_percent'],
                'total_weight_kg' => ['value', 'trend_percent'],
                'open_alerts' => ['value', 'trend_percent'],
                'fuel_cost' => ['value', 'trend_percent'],
                'revenue' => ['value', 'trend_percent'],
            ],
        ]);

    $this->getJson('/api/v1/dashboard/shipments-by-status')
        ->assertOk()
        ->assertJsonCount(7, 'data');

    $this->getJson('/api/v1/dashboard/weekly-shipments')
        ->assertOk()
        ->assertJsonCount(7, 'data');

    $this->getJson('/api/v1/dashboard/activity')->assertOk();
    $alertsRes = $this->getJson('/api/v1/dashboard/alerts')->assertOk();

    $firstAlertId = $alertsRes->json('data.0.public_id');
    if ($firstAlertId !== null) {
        $initialOpenCount = count($alertsRes->json('data'));

        $resolvedRes = $this->patchJson("/api/v1/alerts/{$firstAlertId}/resolve")
            ->assertOk();

        expect($resolvedRes->json('data.resolved_at'))->not->toBeNull();

        $afterIds = collect($this->getJson('/api/v1/dashboard/alerts')->assertOk()->json('data'))
            ->pluck('public_id')
            ->all();

        expect($afterIds)->not->toContain($firstAlertId);
        expect($initialOpenCount)->toBeGreaterThan(0);
    }
});

it('uploads and downloads multipart shipment documents and POD signature/photo', function (): void {
    Storage::fake('public');

    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    Sanctum::actingAs($dispatcher);

    $origin = Location::factory()->create(['region' => 'EU', 'city' => 'Rotterdam']);
    $destination = Location::factory()->create(['region' => 'EU', 'city' => 'Berlin']);

    $created = $this->postJson('/api/v1/shipments', [
        'origin_id' => $origin->id,
        'destination_id' => $destination->id,
        'customer_name' => 'Nordic Cold Chain',
        'scheduled_start' => now()->addHour()->toIso8601String(),
        'scheduled_end' => now()->addHours(10)->toIso8601String(),
    ])->assertCreated();

    $shipmentId = $created->json('data.id');

    $bolFile = UploadedFile::fake()->create('bill-of-lading.pdf', 84, 'application/pdf');
    $docRes = $this->post("/api/v1/shipments/{$shipmentId}/documents", [
        'name' => 'bill-of-lading.pdf',
        'type' => 'BOL',
        'file' => $bolFile,
    ], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('data.has_file', true);

    $docId = $docRes->json('data.id');
    Storage::disk('public')->assertExists($docRes->json('data.file_path'));

    $this->get("/api/v1/shipments/{$shipmentId}/documents/{$docId}/download")
        ->assertOk()
        ->assertHeader('content-disposition');

    $signature = UploadedFile::fake()->create('pod-signature.png', 24, 'image/png');
    $photo = UploadedFile::fake()->create('dock-photo.jpg', 120, 'image/jpeg');

    $podRes = $this->post("/api/v1/shipments/{$shipmentId}/proof-of-delivery", [
        'signed_by' => 'Dock Lead Hoffman',
        'notes' => 'Delivered to Bay 4 intact.',
        'signature' => $signature,
        'photo' => $photo,
    ], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('data.signed_by', 'Dock Lead Hoffman');

    Storage::disk('public')->assertExists($podRes->json('data.signature_path'));
    Storage::disk('public')->assertExists($podRes->json('data.photo_path'));
    expect($podRes->json('data.signature_url'))->not->toBeNull();
    expect($podRes->json('data.photo_url'))->not->toBeNull();
});

it('supports server-side pagination, filtering, search, and weight sorting on shipments', function (): void {
    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    Sanctum::actingAs($dispatcher);

    $euOrigin = Location::factory()->create(['region' => 'EU', 'city' => 'Rotterdam']);
    $euDest = Location::factory()->create(['region' => 'EU', 'city' => 'Hamburg']);
    $usOrigin = Location::factory()->create(['region' => 'US', 'city' => 'Chicago']);
    $usDest = Location::factory()->create(['region' => 'US', 'city' => 'Dallas']);

    $this->postJson('/api/v1/shipments', [
        'origin_id' => $euOrigin->id,
        'destination_id' => $euDest->id,
        'customer_name' => 'Alpha Heavy Logistics',
        'scheduled_start' => now()->addHours(2)->toIso8601String(),
        'scheduled_end' => now()->addHours(10)->toIso8601String(),
        'freight_units' => [
            ['description' => 'Steel Coils', 'weight_kg' => 8500, 'pallets' => 4, 'route_code' => 'RTM-HAM'],
        ],
    ])->assertCreated();

    $this->postJson('/api/v1/shipments', [
        'origin_id' => $euOrigin->id,
        'destination_id' => $euDest->id,
        'customer_name' => 'Beta Light Parcels',
        'scheduled_start' => now()->addHours(3)->toIso8601String(),
        'scheduled_end' => now()->addHours(12)->toIso8601String(),
        'freight_units' => [
            ['description' => 'Electronics Boxes', 'weight_kg' => 1200, 'pallets' => 2, 'route_code' => 'RTM-HAM'],
        ],
    ])->assertCreated();

    $this->postJson('/api/v1/shipments', [
        'origin_id' => $usOrigin->id,
        'destination_id' => $usDest->id,
        'customer_name' => 'US Corridor Freight',
        'scheduled_start' => now()->addHours(4)->toIso8601String(),
        'scheduled_end' => now()->addHours(14)->toIso8601String(),
        'freight_units' => [
            ['description' => 'Machinery', 'weight_kg' => 5000, 'pallets' => 3, 'route_code' => 'CHI-DAL'],
        ],
    ])->assertCreated();

    $this->getJson('/api/v1/shipments?filter[region]=EU&sort=-freight_units_sum_weight_kg&page=1&per_page=1')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.total', 2)
        ->assertJsonPath('meta.last_page', 2)
        ->assertJsonPath('data.0.customer_name', 'Alpha Heavy Logistics');

    $this->getJson('/api/v1/shipments?filter[region]=EU&sort=-freight_units_sum_weight_kg&page=2&per_page=1')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.customer_name', 'Beta Light Parcels');
});
