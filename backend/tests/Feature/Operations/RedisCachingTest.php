<?php

use App\Enums\ShipmentStatus;
use App\Enums\UserRole;
use App\Events\VehiclePositionUpdated;
use App\Jobs\StoreGpsPositionsBatchJob;
use App\Models\Alert;
use App\Models\Driver;
use App\Models\FuelLog;
use App\Models\Location;
use App\Models\Shipment;
use App\Models\ShipmentTrackingLink;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleLatestPosition;
use App\Models\WorkOrder;
use App\Services\DashboardService;
use App\Services\FuelService;
use App\Services\MaintenanceService;
use App\Services\ReportService;
use App\Services\SettingsService;
use App\Services\TrackingService;
use App\Support\FleetCache;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
    Cache::flush();
});

it('caches dashboard KPIs and charts and automatically invalidates on shipment and alert mutations', function (): void {
    $admin = User::factory()->withRole(UserRole::Admin)->create();
    Sanctum::actingAs($admin);

    $origin = Location::factory()->create(['region' => 'EU']);
    $destination = Location::factory()->create(['region' => 'EU']);
    $vehicle = Vehicle::factory()->create(['status' => 'in_transit']);

    Shipment::factory()->create([
        'origin_id' => $origin->id,
        'destination_id' => $destination->id,
        'vehicle_id' => $vehicle->id,
        'status' => ShipmentStatus::Delivered->value,
        'revenue' => 2500,
        'scheduled_start' => now()->subDay(),
    ]);

    $dashboard = app(DashboardService::class);
    $cache = app(FleetCache::class);

    // Cold read executes queries and caches result
    DB::enableQueryLog();
    DB::flushQueryLog();
    $first = $dashboard->getKpis(30, 'EU');
    $coldQueryCount = count(DB::getQueryLog());

    // Warm read returns from cache with zero SQL queries
    DB::flushQueryLog();
    $second = $dashboard->getKpis(30, 'EU');
    $warmQueryCount = count(DB::getQueryLog());
    DB::disableQueryLog();

    expect($coldQueryCount)->toBeGreaterThan(5)
        ->and($warmQueryCount)->toBe(0)
        ->and($second)->toEqual($first)
        ->and($first['revenue']['value'])->toEqual(2500.0);

    $versionBefore = $cache->version(FleetCache::NS_DASHBOARD);

    // Creating a new shipment invalidates the dashboard namespace automatically
    Shipment::factory()->create([
        'origin_id' => $origin->id,
        'destination_id' => $destination->id,
        'vehicle_id' => $vehicle->id,
        'status' => ShipmentStatus::Delivered->value,
        'revenue' => 1500,
        'scheduled_start' => now()->subHours(2),
    ]);

    expect($cache->version(FleetCache::NS_DASHBOARD))->toBeGreaterThan($versionBefore);

    $afterShipment = $dashboard->getKpis(30, 'EU');
    expect($afterShipment['revenue']['value'])->toEqual(4000.0);

    // Creating and resolving an alert invalidates dashboard KPIs
    $alert = Alert::create([
        'type' => 'delay',
        'severity' => 'critical',
        'vehicle_id' => $vehicle->id,
        'message' => 'Test critical delay alert',
    ]);

    expect($dashboard->getKpis(30)['open_alerts']['value'])->toBe(1);

    $dashboard->resolveAlert($alert, $admin);
    expect($dashboard->getKpis(30)['open_alerts']['value'])->toBe(0);
});

it('caches live tracking vehicle snapshot and invalidates on GPS position ingestion', function (): void {
    Event::fake([VehiclePositionUpdated::class]);
    Queue::fake([StoreGpsPositionsBatchJob::class]);

    $vehicle = Vehicle::factory()->create(['plate' => 'NL-CACHE-1']);
    VehicleLatestPosition::create([
        'vehicle_id' => $vehicle->id,
        'lat' => 51.92,
        'lng' => 4.47,
        'speed' => 70.0,
        'heading' => 90.0,
        'recorded_at' => now()->subMinute(),
    ]);

    $tracking = app(TrackingService::class);

    // Cold read populates cache
    DB::enableQueryLog();
    DB::flushQueryLog();
    $first = $tracking->getLiveVehicles();
    $coldQueries = count(DB::getQueryLog());

    // Warm read serves directly from cache with zero SQL queries
    DB::flushQueryLog();
    $second = $tracking->getLiveVehicles();
    $warmQueries = count(DB::getQueryLog());
    DB::disableQueryLog();

    expect($coldQueries)->toBeGreaterThan(0)
        ->and($warmQueries)->toBe(0)
        ->and($second[0]['lat'])->toEqual(51.92);

    // Ingesting a new GPS ping invalidates live tracking cache
    $tracking->ingestPositions([[
        'vehicle_id' => $vehicle->id,
        'lat' => 52.50,
        'lng' => 5.10,
        'speed' => 84.0,
        'heading' => 45.0,
    ]]);

    $afterIngest = $tracking->getLiveVehicles();
    expect($afterIngest[0]['lat'])->toEqual(52.50)
        ->and($afterIngest[0]['speed'])->toEqual(84.0);
});

it('caches public tracking payloads across repeated polls while counting views and invalidating on updates', function (): void {
    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    Sanctum::actingAs($dispatcher);

    $origin = Location::factory()->create(['region' => 'EU', 'city' => 'Rotterdam']);
    $destination = Location::factory()->create(['region' => 'EU', 'city' => 'Hamburg']);

    $created = $this->postJson('/api/v1/shipments', [
        'origin_id' => $origin->id,
        'destination_id' => $destination->id,
        'customer_name' => 'Baltic Cargo GmbH',
        'scheduled_start' => now()->subHour()->toIso8601String(),
        'scheduled_end' => now()->addHours(8)->toIso8601String(),
    ])->assertCreated();

    $shipmentId = $created->json('data.id');
    $token = $created->json('data.tracking_link.token');

    $this->app['auth']->forgetGuards();

    // Cold public request builds and caches payload
    DB::enableQueryLog();
    DB::flushQueryLog();
    $this->getJson("/api/v1/public/track/{$token}")
        ->assertOk()
        ->assertJsonPath('data.shipment.status', 'queued');
    $coldQueries = count(DB::getQueryLog());

    // Warm public poll hits cache (only token check + atomic view_count increment, skipping all 9 relations)
    DB::flushQueryLog();
    $this->getJson("/api/v1/public/track/{$token}")
        ->assertOk()
        ->assertJsonPath('data.shipment.status', 'queued');
    $warmQueries = count(DB::getQueryLog());
    DB::disableQueryLog();

    $link = ShipmentTrackingLink::where('token', $token)->firstOrFail();
    expect($warmQueries)->toBeLessThan($coldQueries)
        ->and($warmQueries)->toBeLessThanOrEqual(3)
        ->and($link->view_count)->toBe(2);

    // Updating shipment status invalidates cached public payload immediately
    Sanctum::actingAs($dispatcher);
    $this->patchJson("/api/v1/shipments/{$shipmentId}/status", [
        'status' => ShipmentStatus::Loading->value,
    ])->assertOk();

    $this->app['auth']->forgetGuards();
    $this->getJson("/api/v1/public/track/{$token}")
        ->assertOk()
        ->assertJsonPath('data.shipment.status', 'loading');
});

it('caches reports, fuel trend, maintenance analytics, settings, and reference lists with automatic invalidation', function (): void {
    $admin = User::factory()->withRole(UserRole::Admin)->create();
    Sanctum::actingAs($admin);

    $vehicle = Vehicle::factory()->create(['status' => 'in_transit']);
    $driver = Driver::factory()->create();

    FuelLog::factory()->create([
        'vehicle_id' => $vehicle->id,
        'driver_id' => $driver->id,
        'liters' => 200,
        'cost' => 360,
        'distance_km' => 800,
        'filled_at' => now()->subDay(),
    ]);

    WorkOrder::factory()->create([
        'vehicle_id' => $vehicle->id,
        'cost' => 950,
    ]);

    $reports = app(ReportService::class);
    $fuel = app(FuelService::class);
    $maintenance = app(MaintenanceService::class);
    $settings = app(SettingsService::class);

    // Prime caches
    $reports->getCostBreakdown();
    $fuel->getCostPerKmTrend();
    $maintenance->getCostPerVehicle();
    $settings->getCompanySettings();
    $settings->listIntegrations();

    // Warm reads execute zero SQL queries
    DB::enableQueryLog();
    DB::flushQueryLog();
    $costBefore = $reports->getCostBreakdown();
    $fuel->getCostPerKmTrend();
    $maintBefore = $maintenance->getCostPerVehicle();
    $companyBefore = $settings->getCompanySettings();
    $settings->listIntegrations();
    $warmQueries = count(DB::getQueryLog());
    DB::disableQueryLog();

    expect($warmQueries)->toBe(0)
        ->and($maintBefore[0]['total_cost'])->toEqual(950.0);

    // Mutations invalidate their respective namespaces
    FuelLog::factory()->create([
        'vehicle_id' => $vehicle->id,
        'driver_id' => $driver->id,
        'liters' => 100,
        'cost' => 240,
        'distance_km' => 400,
        'filled_at' => now(),
    ]);

    $costAfter = $reports->getCostBreakdown();
    expect($costAfter['categories'][0]['amount'])->toBeGreaterThan($costBefore['categories'][0]['amount']);

    $settings->updateCompanySettings(['company_name' => 'Waygrid Redis Freight']);
    expect($settings->getCompanySettings()->company_name)->toBe('Waygrid Redis Freight')
        ->and($companyBefore->company_name)->not->toBe('Waygrid Redis Freight');

    // Reference endpoint caching (/geofences) + invalidation on create
    $this->getJson('/api/v1/geofences')->assertOk()->assertJsonCount(0, 'data');

    $this->postJson('/api/v1/geofences', [
        'name' => 'Munich Hub',
        'type' => 'depot',
        'center_lat' => 48.1351,
        'center_lng' => 11.5820,
        'radius_m' => 10000,
        'color' => '#7C3AED',
    ])->assertCreated();

    $this->getJson('/api/v1/geofences')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Munich Hub');
});

it('prevents concurrent dispatch double-booking using distributed cache locks', function (): void {
    config()->set('haulora.cache.locks.dispatch_wait_seconds', 0);

    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    Sanctum::actingAs($dispatcher);

    $vehicle = Vehicle::factory()->create(['status' => 'available', 'capacity_kg' => 20000]);
    $driver = Driver::factory()->create(['hours_this_week' => 20, 'license_expires_at' => now()->addYear()]);
    $shipment = Shipment::factory()->create([
        'status' => ShipmentStatus::Queued->value,
        'vehicle_id' => null,
        'driver_id' => null,
        'scheduled_start' => now()->addHours(2),
        'scheduled_end' => now()->addHours(6),
    ]);

    $lock = Cache::lock("haulora:lock:dispatch:vehicle:{$vehicle->id}", 10);
    expect($lock->get())->toBeTrue();

    try {
        $this->postJson('/api/v1/dispatch/assign', [
            'shipment_id' => $shipment->id,
            'driver_id' => $driver->id,
            'vehicle_id' => $vehicle->id,
        ])->assertStatus(409)
            ->assertJsonPath('code', 'DISPATCH_RESOURCE_LOCKED');
    } finally {
        $lock->release();
    }

    // Once released, assignment succeeds normally
    $this->postJson('/api/v1/dispatch/assign', [
        'shipment_id' => $shipment->id,
        'driver_id' => $driver->id,
        'vehicle_id' => $vehicle->id,
    ])->assertOk();
});
