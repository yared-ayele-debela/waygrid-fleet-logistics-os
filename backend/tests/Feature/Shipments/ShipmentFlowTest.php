<?php

use App\Enums\ShipmentStatus;
use App\Enums\UserRole;
use App\Events\ShipmentStatusChanged;
use App\Models\Location;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Event;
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
    $this->getJson('/api/v1/dashboard/alerts')->assertOk();
});
