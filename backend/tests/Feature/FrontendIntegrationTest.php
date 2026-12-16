<?php

use App\Enums\UserRole;
use App\Models\Depot;
use App\Models\Driver;
use App\Models\DriverViolation;
use App\Models\MaintenanceSchedule;
use App\Models\User;
use App\Models\Vehicle;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Broadcast;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('resolves a driver safety violation via PATCH /api/v1/drivers/{driver}/violations/{violation}/resolve', function (): void {
    $admin = User::factory()->create(['role' => UserRole::Admin->value]);
    $admin->syncRoles([UserRole::Admin->value]);
    Sanctum::actingAs($admin);

    $driver = Driver::factory()->create();
    $violation = DriverViolation::create([
        'driver_id' => $driver->id,
        'type' => 'HOS Overrun',
        'severity' => 'high',
        'description' => 'Exceeded 11h daily driving window by 20m.',
        'occurred_at' => now()->subDays(2),
        'resolved_at' => null,
    ]);

    $response = $this->patchJson("/api/v1/drivers/{$driver->id}/violations/{$violation->id}/resolve");

    $response->assertOk()
        ->assertJsonPath('data.id', $violation->id)
        ->assertJsonPath('data.is_resolved', true);

    expect($violation->fresh()->resolved_at)->not->toBeNull();
});

it('creates a shipment using dynamic origin_city and destination_city from the React modal', function (): void {
    $dispatcher = User::factory()->create(['role' => UserRole::Dispatcher->value]);
    $dispatcher->syncRoles([UserRole::Dispatcher->value]);
    Sanctum::actingAs($dispatcher);

    $response = $this->postJson('/api/v1/shipments', [
        'origin_city' => 'Rotterdam',
        'origin_country' => 'Netherlands',
        'origin_address' => 'Maasvlakte Dock 14',
        'destination_city' => 'Berlin',
        'destination_country' => 'Germany',
        'destination_address' => 'Westhafen Terminal 3',
        'region' => 'EU',
        'customer_name' => 'Nordic MedTech BV',
        'scheduled_start' => now()->addHours(2)->toIso8601String(),
        'scheduled_end' => now()->addHours(14)->toIso8601String(),
        'freight_units' => [
            [
                'description' => 'Cold-Chain Diagnostics',
                'weight_kg' => 1250,
                'pallets' => 4,
                'route_code' => 'ROT-BER',
                'temperature_controlled' => true,
                'priority' => 'express',
            ],
        ],
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.origin.city', 'Rotterdam')
        ->assertJsonPath('data.destination.city', 'Berlin')
        ->assertJsonPath('data.customer_name', 'Nordic MedTech BV');

    $this->getJson('/api/v1/locations?q=Rotterdam')
        ->assertOk()
        ->assertJsonFragment(['city' => 'Rotterdam']);
});

it('exposes next_service_km and next_service_date on VehicleResource and allows Vite CORS origin', function (): void {
    $manager = User::factory()->create(['role' => UserRole::FleetManager->value]);
    $manager->syncRoles([UserRole::FleetManager->value]);
    Sanctum::actingAs($manager);

    $depot = Depot::factory()->create();
    $vehicle = Vehicle::factory()->create(['depot_id' => $depot->id, 'odometer_km' => 112000]);
    MaintenanceSchedule::create([
        'vehicle_id' => $vehicle->id,
        'type' => 'Oil & Brake Preventive Service',
        'interval_km' => 30000,
        'interval_days' => 90,
        'last_done_at' => now()->subDays(70),
        'last_done_odometer_km' => 90000,
        'next_due_at' => now()->addDays(20),
        'next_due_km' => 120000,
    ]);

    $response = $this->withHeaders([
        'Origin' => 'http://localhost:5173',
    ])->getJson("/api/v1/vehicles/{$vehicle->id}");

    $response->assertOk()
        ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173')
        ->assertJsonPath('data.next_service_km', 120000)
        ->assertJsonPath('data.next_service_date', now()->addDays(20)->toDateString());
});

it('persists shipment documents, exposes shipment weight sums, filters reports by region, and flags dispatch conflicts', function (): void {
    $admin = User::factory()->create(['role' => UserRole::Admin->value]);
    $admin->syncRoles([UserRole::Admin->value]);
    Sanctum::actingAs($admin);

    $euDepot = Depot::factory()->create(['region' => 'EU']);
    $maintVehicle = Vehicle::factory()->create([
        'depot_id' => $euDepot->id,
        'status' => 'maintenance',
    ]);
    $driver = Driver::factory()->create(['depot_id' => $euDepot->id]);

    $createRes = $this->postJson('/api/v1/shipments', [
        'origin_city' => 'Antwerp',
        'origin_country' => 'Belgium',
        'origin_address' => 'Port Quay 9',
        'destination_city' => 'Munich',
        'destination_country' => 'Germany',
        'destination_address' => 'Riem Hub',
        'region' => 'EU',
        'vehicle_id' => $maintVehicle->id,
        'driver_id' => $driver->id,
        'scheduled_start' => now()->addHour()->toIso8601String(),
        'scheduled_end' => now()->addHours(9)->toIso8601String(),
        'freight_units' => [
            [
                'description' => 'Precision Robotics',
                'weight_kg' => 2400,
                'pallets' => 6,
                'route_code' => 'ANT-MUN',
            ],
        ],
    ])->assertCreated();

    $shipmentId = $createRes->json('data.id');

    $this->postJson("/api/v1/shipments/{$shipmentId}/documents", [
        'name' => 'CMR-Waybill-2026.pdf',
        'type' => 'BOL',
        'size_kb' => 312,
    ])->assertCreated()
        ->assertJsonPath('data.name', 'CMR-Waybill-2026.pdf');

    $this->getJson("/api/v1/shipments/{$shipmentId}")
        ->assertOk()
        ->assertJsonPath('data.documents.0.name', 'CMR-Waybill-2026.pdf');

    $this->getJson('/api/v1/shipments')
        ->assertOk()
        ->assertJsonPath('data.0.total_weight_kg', 2400)
        ->assertJsonPath('data.0.freight_units_count', 1);

    $this->getJson('/api/v1/dispatch/board')
        ->assertOk()
        ->assertJsonPath('data.columns.assigned.0.conflict_reason', "Vehicle {$maintVehicle->plate} is currently maintenance.");

    $this->getJson('/api/v1/dashboard/kpis?region=EU')
        ->assertOk()
        ->assertJsonPath('data.active_trucks.total', 1);

    $this->getJson('/api/v1/reports/utilization?region=EU')
        ->assertOk()
        ->assertJsonPath('data.total_vehicles', 1);
});

it('allows stateless Bearer login from localhost:5173 without CSRF token mismatch', function (): void {
    $user = User::factory()->create([
        'email' => 'spa@haulora.io',
        'password' => bcrypt('password'),
        'role' => UserRole::Admin->value,
    ]);
    $user->syncRoles([UserRole::Admin->value]);

    $response = $this->withHeaders([
        'Origin' => 'http://localhost:5173',
        'Referer' => 'http://localhost:5173/login',
    ])->postJson('/api/v1/auth/login', [
        'email' => 'spa@haulora.io',
        'password' => 'password',
        'device_name' => 'vite-spa',
    ]);

    $response->assertOk()
        ->assertJsonStructure(['data' => ['token', 'user']]);
});

it('accepts public marketing demo and newsletter leads on POST /api/v1/leads', function (): void {
    $this->postJson('/api/v1/leads', [
        'type' => 'demo',
        'name' => 'Pieter van Dijk',
        'email' => 'pieter@nordfreight.eu',
        'company' => 'NordFreight Logistics',
        'fleet_size' => '16-50',
        'plan' => 'Growth',
        'message' => 'Interested in visual bay loading.',
    ])->assertCreated()
        ->assertJsonPath('data.type', 'demo')
        ->assertJsonPath('data.email', 'pieter@nordfreight.eu');

    $this->postJson('/api/v1/leads', [
        'type' => 'newsletter',
        'email' => 'ops@kestrel.us',
    ])->assertCreated()
        ->assertJsonPath('data.type', 'newsletter');

    $this->postJson('/api/v1/leads', [
        'type' => 'demo',
        'email' => 'not-an-email',
    ])->assertStatus(422)
        ->assertJsonValidationErrors(['name', 'email']);
});

it('authorizes private Reverb channels on POST /broadcasting/auth via Sanctum Bearer token', function (): void {
    config()->set('broadcasting.default', 'reverb');
    config()->set('broadcasting.connections.reverb.key', 'haulora-reverb-key');
    config()->set('broadcasting.connections.reverb.secret', 'haulora-reverb-secret');
    config()->set('broadcasting.connections.reverb.app_id', 'haulora-app');
    Broadcast::purge();
    require base_path('routes/channels.php');

    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    $dispatcherToken = $dispatcher->createToken('vite-spa')->plainTextToken;

    $this->withHeaders([
        'Origin' => 'http://localhost:5173',
        'Authorization' => 'Bearer '.$dispatcherToken,
    ])->postJson('/broadcasting/auth', [
        'socket_id' => '1234.5678',
        'channel_name' => 'private-fleet.tracking',
    ])->assertOk()
        ->assertJsonStructure(['auth']);

    $this->withHeaders([
        'Authorization' => 'Bearer '.$dispatcherToken,
    ])->postJson('/broadcasting/auth', [
        'socket_id' => '1234.5678',
        'channel_name' => 'private-dispatch.board',
    ])->assertOk()
        ->assertJsonStructure(['auth']);
});

it('denies drivers access to private-dispatch.board on POST /broadcasting/auth', function (): void {
    config()->set('broadcasting.default', 'reverb');
    config()->set('broadcasting.connections.reverb.key', 'haulora-reverb-key');
    config()->set('broadcasting.connections.reverb.secret', 'haulora-reverb-secret');
    config()->set('broadcasting.connections.reverb.app_id', 'haulora-app');
    Broadcast::purge();
    require base_path('routes/channels.php');

    $driver = User::factory()->withRole(UserRole::Driver)->create();
    $driverToken = $driver->createToken('driver-app')->plainTextToken;

    $this->withHeaders([
        'Origin' => 'http://localhost:5173',
        'Authorization' => 'Bearer '.$driverToken,
    ])->postJson('/broadcasting/auth', [
        'socket_id' => '1234.5678',
        'channel_name' => 'private-dispatch.board',
    ])->assertForbidden();
});
