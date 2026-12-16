<?php

use App\Enums\ShipmentStatus;
use App\Enums\UserRole;
use App\Events\AlertCreated;
use App\Events\VehiclePositionUpdated;
use App\Jobs\GenerateReportExportJob;
use App\Jobs\StoreGpsPositionsBatchJob;
use App\Models\Driver;
use App\Models\FuelLog;
use App\Models\GpsPosition;
use App\Models\Location;
use App\Models\MaintenanceSchedule;
use App\Models\Shipment;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleDocument;
use App\Models\VehicleLatestPosition;
use App\Services\ReportService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('ingests GPS positions via API key, upserts vehicle_latest_positions, queues batch insert into gps_positions, updates shipment progress, and broadcasts event', function (): void {
    Event::fake([VehiclePositionUpdated::class]);
    Queue::fake([StoreGpsPositionsBatchJob::class]);

    $origin = Location::factory()->create(['lat' => 40.0, 'lng' => -80.0]);
    $destination = Location::factory()->create(['lat' => 42.0, 'lng' => -80.0]);
    $vehicle = Vehicle::factory()->create();
    $shipment = Shipment::factory()->create([
        'origin_id' => $origin->id,
        'destination_id' => $destination->id,
        'vehicle_id' => $vehicle->id,
        'status' => ShipmentStatus::InTransit->value,
        'progress_percent' => 10,
    ]);

    // Missing or wrong API key -> 401
    $this->postJson('/api/v1/tracking/positions', [
        'vehicle_id' => $vehicle->id,
        'lat' => 41.0,
        'lng' => -80.0,
        'speed' => 88,
    ])->assertUnauthorized()
        ->assertJsonPath('code', 'UNAUTHORIZED_DEVICE');

    // Valid API key -> 201, upserts vehicle_latest_positions (including OBD-II sensors), queues batch insert, recalculates progress ~50%
    $this->withHeader('X-GPS-API-Key', config('haulora.gps_ingest_api_key'))
        ->postJson('/api/v1/tracking/positions', [
            'vehicle_id' => $vehicle->id,
            'lat' => 41.0,
            'lng' => -80.0,
            'speed' => 88,
            'heading' => 0,
            'fuel_level_pct' => 64.5,
            'engine_temp_c' => 91.2,
            'battery_volts' => 24.6,
            'tire_pressure_psi' => 108.4,
        ])->assertCreated()
        ->assertJsonPath('data.ingested_count', 1)
        ->assertJsonPath('data.shipment_progress_percent', 50)
        ->assertJsonPath('data.position.fuel_level_pct', 64.5)
        ->assertJsonPath('data.position.engine_temp_c', 91.2)
        ->assertJsonPath('data.position.battery_volts', 24.6)
        ->assertJsonPath('data.position.tire_pressure_psi', 108.4);

    $latestPos = VehicleLatestPosition::where('vehicle_id', $vehicle->id)->first();
    expect($shipment->fresh()->progress_percent)->toBe(50)
        ->and($latestPos?->lat)->toBe(41.0)
        ->and($latestPos?->fuel_level_pct)->toBe(64.5)
        ->and($latestPos?->engine_temp_c)->toBe(91.2)
        ->and($latestPos?->battery_volts)->toBe(24.6)
        ->and($latestPos?->tire_pressure_psi)->toBe(108.4)
        ->and(GpsPosition::where('vehicle_id', $vehicle->id)->count())->toBe(0);

    Queue::assertPushed(StoreGpsPositionsBatchJob::class, function (StoreGpsPositionsBatchJob $job): bool {
        $job->handle();

        return count($job->rows) === 1;
    });

    expect(GpsPosition::where('vehicle_id', $vehicle->id)->count())->toBe(1);
    Event::assertDispatched(VehiclePositionUpdated::class);

    // Live tracking reads from vehicle_latest_positions & history/telemetry read from gps_positions
    $admin = User::factory()->withRole(UserRole::Admin)->create();
    Sanctum::actingAs($admin);

    $this->getJson('/api/v1/tracking/vehicles')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.lat', 41)
        ->assertJsonPath('data.0.fuel_level_pct', 64.5)
        ->assertJsonPath('data.0.engine_temp_c', 91.2)
        ->assertJsonPath('data.0.battery_volts', 24.6)
        ->assertJsonPath('data.0.tire_pressure_psi', 108.4);

    $this->getJson("/api/v1/tracking/vehicles/{$vehicle->public_id}/history")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.fuel_level_pct', 64.5)
        ->assertJsonPath('data.0.tire_pressure_psi', 108.4);

    $this->getJson("/api/v1/vehicles/{$vehicle->public_id}/telemetry")
        ->assertOk()
        ->assertJsonPath('data.latest_position.fuel_level_pct', 64.5)
        ->assertJsonPath('data.latest_position.engine_temp_c', 91.2)
        ->assertJsonPath('data.latest_position.battery_volts', 24.6)
        ->assertJsonPath('data.latest_position.tire_pressure_psi', 108.4)
        ->assertJsonPath('data.history.0.fuel_level_pct', 64.5)
        ->assertJsonPath('data.history.0.engine_temp_c', 91.2);

    // Geofence CRUD (create, list, update radius/center, delete)
    $gf = $this->postJson('/api/v1/geofences', [
        'name' => 'Rotterdam Port Zone',
        'type' => 'depot',
        'center_lat' => 51.9244,
        'center_lng' => 4.4777,
        'radius_m' => 15000,
        'color' => '#7C3AED',
    ])->assertCreated();

    $gfId = $gf->json('data.public_id');

    $this->putJson("/api/v1/geofences/{$gfId}", [
        'name' => 'Rotterdam Maasvlakte Zone',
        'radius_m' => 22000,
        'color' => '#0EA5E9',
    ])->assertOk()
        ->assertJsonPath('data.name', 'Rotterdam Maasvlakte Zone')
        ->assertJsonPath('data.radius_m', 22000)
        ->assertJsonPath('data.color', '#0EA5E9');

    $this->deleteJson("/api/v1/geofences/{$gfId}")
        ->assertNoContent();
});

it('handles maintenance work orders, schedules, reminders, and fuel anomaly alerts', function (): void {
    Event::fake([AlertCreated::class]);

    $fleetManager = User::factory()->withRole(UserRole::FleetManager)->create();
    Sanctum::actingAs($fleetManager);

    $vehicle = Vehicle::factory()->create(['odometer_km' => 120000]);
    $driver = Driver::factory()->create();

    // Work Order CRUD
    $wo = $this->postJson('/api/v1/work-orders', [
        'vehicle_id' => $vehicle->id,
        'title' => 'Air Brake Service',
        'cost' => 1450,
    ])->assertCreated();

    $this->patchJson('/api/v1/work-orders/'.$wo->json('data.public_id'), [
        'status' => 'done',
    ])->assertOk()->assertJsonPath('data.status', 'done');

    // Schedule CRUD + reminders + combined calendar (work orders + recurring schedules)
    $scheduleRes = $this->postJson('/api/v1/maintenance-schedules', [
        'vehicle_id' => $vehicle->id,
        'type' => 'Brake Inspection',
        'interval_km' => 30000,
        'interval_days' => 180,
        'next_due_km' => 121000,
        'next_due_at' => now()->addDays(5)->toIso8601String(),
    ])->assertCreated();

    $scheduleId = $scheduleRes->json('data.id');

    $this->getJson('/api/v1/maintenance-schedules')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->putJson("/api/v1/maintenance-schedules/{$scheduleId}", [
        'type' => 'Full Air Brake Inspection',
        'interval_km' => 25000,
    ])->assertOk()
        ->assertJsonPath('data.type', 'Full Air Brake Inspection')
        ->assertJsonPath('data.interval_km', 25000);

    $this->getJson('/api/v1/maintenance/reminders')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $from = now()->subDays(1)->toDateString();
    $to = now()->addDays(10)->toDateString();
    $calendarSources = collect(
        $this->getJson("/api/v1/maintenance/calendar?from={$from}&to={$to}")
            ->assertOk()
            ->json('data')
    )->pluck('source')->all();

    expect($calendarSources)->toContain('work_order')->toContain('schedule');

    $this->deleteJson("/api/v1/maintenance-schedules/{$scheduleId}")
        ->assertNoContent();

    $this->getJson('/api/v1/maintenance/cost-per-vehicle')
        ->assertOk()
        ->assertJsonPath('data.0.total_cost', 1450);

    // Fuel baseline + anomaly trigger (>1.3x baseline)
    FuelLog::factory()->create([
        'vehicle_id' => $vehicle->id,
        'driver_id' => $driver->id,
        'liters' => 300,
        'distance_km' => 1000, // 30 L/100km baseline
    ]);

    $this->postJson('/api/v1/fuel-logs', [
        'vehicle_id' => $vehicle->id,
        'driver_id' => $driver->id,
        'liters' => 480, // 48 L/100km -> anomaly!
        'cost' => 840,
        'odometer_km' => 121000,
        'distance_km' => 1000,
        'station' => 'Shell A2',
        'filled_at' => now()->toIso8601String(),
    ])->assertCreated()
        ->assertJsonPath('data.is_anomaly', true);

    Event::assertDispatched(AlertCreated::class);

    $this->getJson('/api/v1/fuel/anomalies')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->getJson('/api/v1/fuel/cost-per-km')->assertOk();

    // Server-side fuel-logs filtering (is_anomaly=true/false), search, sorting, and pagination
    $this->getJson('/api/v1/fuel-logs?filter[is_anomaly]=true&sort=-cost&page=1&per_page=10')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.station', 'Shell A2');

    $this->getJson('/api/v1/fuel-logs?filter[is_anomaly]=false&sort=station&page=1&per_page=10')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.total', 1);
});

it('serves reports, queues CSV and PDF exports, manages settings, and runs daily compliance command', function (): void {
    Queue::fake();
    Event::fake([AlertCreated::class]);

    $admin = User::factory()->withRole(UserRole::Admin)->create();
    Sanctum::actingAs($admin);

    // Reports endpoints
    $this->getJson('/api/v1/reports/utilization')->assertOk();
    $this->getJson('/api/v1/reports/on-time-rate')->assertOk();
    $this->getJson('/api/v1/reports/cost-breakdown')->assertOk();
    $this->getJson('/api/v1/reports/driver-ranking')->assertOk();

    // Queued CSV & PDF exports are persisted in report_exports
    $csvRes = $this->getJson('/api/v1/reports/driver-ranking/export?format=csv')
        ->assertAccepted()
        ->assertJsonPath('data.status', 'queued');

    $pdfRes = $this->getJson('/api/v1/reports/cost-breakdown/export?format=pdf')
        ->assertAccepted()
        ->assertJsonPath('data.format', 'pdf');

    Queue::assertPushed(GenerateReportExportJob::class, 2);

    $csvPublicId = $csvRes->json('data.public_id');
    $pdfPublicId = $pdfRes->json('data.public_id');

    // Listing user's exports shows both queued records
    $this->getJson('/api/v1/reports/exports')
        ->assertOk()
        ->assertJsonCount(2, 'data');

    // Downloading before completion returns 409 EXPORT_NOT_READY
    $this->getJson("/api/v1/reports/exports/{$csvPublicId}/download")
        ->assertStatus(409)
        ->assertJsonPath('code', 'EXPORT_NOT_READY');

    // Execute job directly against fake storage to confirm Excel CSV and DomPDF generation succeed
    Storage::fake('local');
    (new GenerateReportExportJob('driver-ranking', 'csv', $csvRes->json('data.file_path'), null, null, $admin->id))
        ->handle(app(ReportService::class));
    (new GenerateReportExportJob('cost-breakdown', 'pdf', $pdfRes->json('data.file_path'), null, null, $admin->id))
        ->handle(app(ReportService::class));

    Storage::disk('local')->assertExists($csvRes->json('data.file_path'));
    Storage::disk('local')->assertExists($pdfRes->json('data.file_path'));

    // Exports list now shows completed status with download URLs, and streaming download succeeds
    $this->getJson('/api/v1/reports/exports')
        ->assertOk()
        ->assertJsonPath('data.0.status', 'completed');

    $this->get("/api/v1/reports/exports/{$csvPublicId}/download")
        ->assertOk()
        ->assertHeader('content-disposition');

    $this->get("/api/v1/reports/exports/{$pdfPublicId}/download")
        ->assertOk()
        ->assertHeader('content-disposition');

    // Settings company + depots CRUD + users CRUD/role + notification rules CRUD
    $this->putJson('/api/v1/settings/company', [
        'company_name' => 'Haulora Global Freight',
        'currency' => 'EUR',
    ])->assertOk()->assertJsonPath('data.currency', 'EUR');

    $depotRes = $this->postJson('/api/v1/depots', [
        'name' => 'Antwerp Hub',
        'code' => 'ANR-09',
        'address' => 'Antwerp, Belgium',
        'city' => 'Antwerp',
        'country' => 'Belgium',
        'region' => 'EU',
        'lat' => 51.2194,
        'lng' => 4.4025,
        'capacity_trucks' => 24,
    ])->assertCreated();
    $depotId = $depotRes->json('data.id');

    $this->putJson("/api/v1/depots/{$depotId}", [
        'name' => 'Antwerp Port Hub',
        'capacity_trucks' => 30,
    ])->assertOk()
        ->assertJsonPath('data.name', 'Antwerp Port Hub')
        ->assertJsonPath('data.capacity_trucks', 30);

    $this->deleteJson("/api/v1/depots/{$depotId}")->assertNoContent();

    $targetUser = User::factory()->withRole(UserRole::Driver)->create();
    $this->putJson("/api/v1/users/{$targetUser->public_id}/role", [
        'role' => UserRole::Dispatcher->value,
    ])->assertOk()->assertJsonPath('data.role', 'dispatcher');

    $this->putJson("/api/v1/users/{$targetUser->id}", [
        'name' => 'Updated Dispatcher Name',
        'role' => UserRole::FleetManager->value,
    ])->assertOk()
        ->assertJsonPath('data.name', 'Updated Dispatcher Name')
        ->assertJsonPath('data.role', 'fleet_manager');

    // Admin cannot delete their own account
    $this->deleteJson("/api/v1/users/{$admin->id}")
        ->assertUnprocessable()
        ->assertJsonPath('code', 'CANNOT_DELETE_SELF');

    $this->deleteJson("/api/v1/users/{$targetUser->id}")->assertNoContent();

    $ruleRes = $this->postJson('/api/v1/notification-rules', [
        'event' => 'fuel.anomaly',
        'channel' => 'email',
        'enabled' => true,
    ])->assertCreated();

    $this->deleteJson('/api/v1/notification-rules/'.$ruleRes->json('data.id'))->assertNoContent();

    // Daily compliance command creates alerts for expiring document, license, and due maintenance
    $vehicle = Vehicle::factory()->create(['odometer_km' => 95000]);
    VehicleDocument::create([
        'vehicle_id' => $vehicle->id,
        'type' => 'Insurance',
        'file_path' => 'docs/ins.pdf',
        'expires_at' => now()->addDays(10)->toDateString(),
    ]);
    Driver::factory()->expiredLicense()->create();
    MaintenanceSchedule::create([
        'vehicle_id' => $vehicle->id,
        'type' => 'Oil Service',
        'interval_km' => 30000,
        'interval_days' => 180,
        'next_due_km' => 95500,
        'next_due_at' => now()->addDays(3),
    ]);

    $this->artisan('haulora:run-compliance-checks')->assertSuccessful();
    Event::assertDispatched(AlertCreated::class);

    // Scramble OpenAPI spec is reachable
    $this->getJson('/docs/api.json')
        ->assertOk()
        ->assertJsonPath('info.title', 'Haulora API Documentation');
});

it('computes real per-driver on_time_rate, total_km, and multi-week utilization series from shipments', function (): void {
    $admin = User::factory()->withRole(UserRole::Admin)->create();
    Sanctum::actingAs($admin);

    $vehicle1 = Vehicle::factory()->create(['status' => 'in_transit']);
    $vehicle2 = Vehicle::factory()->create(['status' => 'available']);
    $driver = Driver::factory()->create(['performance_score' => 94]);

    // 3 delivered (600 + 800 + 1000 = 2400 km) + 1 delayed (400 km) + 1 cancelled (999 km excluded)
    // => on_time_rate = 3 / 4 = 75.0%, total_km = 2800.0
    Shipment::factory()->create([
        'driver_id' => $driver->id,
        'vehicle_id' => $vehicle1->id,
        'status' => ShipmentStatus::Delivered->value,
        'distance_km' => 600,
        'scheduled_start' => now()->subWeeks(2)->startOfWeek()->addDay(),
        'scheduled_end' => now()->subWeeks(2)->startOfWeek()->addDays(2),
    ]);
    Shipment::factory()->create([
        'driver_id' => $driver->id,
        'vehicle_id' => $vehicle2->id,
        'status' => ShipmentStatus::Delivered->value,
        'distance_km' => 800,
        'scheduled_start' => now()->subWeeks(2)->startOfWeek()->addDays(3),
        'scheduled_end' => now()->subWeeks(2)->startOfWeek()->addDays(4),
    ]);
    Shipment::factory()->create([
        'driver_id' => $driver->id,
        'vehicle_id' => $vehicle1->id,
        'status' => ShipmentStatus::Delivered->value,
        'distance_km' => 1000,
        'scheduled_start' => now()->startOfWeek()->addHours(4),
        'scheduled_end' => now()->startOfWeek()->addDay(),
    ]);
    Shipment::factory()->create([
        'driver_id' => $driver->id,
        'vehicle_id' => $vehicle1->id,
        'status' => ShipmentStatus::Delayed->value,
        'distance_km' => 400,
        'scheduled_start' => now()->startOfWeek()->addDay(),
        'scheduled_end' => now()->startOfWeek()->addDays(2),
    ]);
    Shipment::factory()->create([
        'driver_id' => $driver->id,
        'vehicle_id' => $vehicle2->id,
        'status' => ShipmentStatus::Cancelled->value,
        'distance_km' => 999,
        'scheduled_start' => now()->startOfWeek()->addDay(),
        'scheduled_end' => now()->startOfWeek()->addDays(2),
    ]);

    // Driver index & show expose real on_time_rate and total_km
    $this->getJson('/api/v1/drivers')
        ->assertOk()
        ->assertJsonPath('data.0.on_time_rate', 75)
        ->assertJsonPath('data.0.total_km', 2800);

    $this->getJson("/api/v1/drivers/{$driver->public_id}")
        ->assertOk()
        ->assertJsonPath('data.on_time_rate', 75)
        ->assertJsonPath('data.total_km', 2800);

    // Driver ranking report exposes real on_time_rate and total_km
    $this->getJson('/api/v1/reports/driver-ranking')
        ->assertOk()
        ->assertJsonPath('data.0.on_time_rate', 75)
        ->assertJsonPath('data.0.total_km', 2800);

    // Utilization report returns a real multi-week time-series array
    $utilRes = $this->getJson('/api/v1/reports/utilization')
        ->assertOk()
        ->assertJsonStructure([
            'data' => [
                'series' => [
                    '*' => [
                        'period',
                        'week_start',
                        'week_end',
                        'active_vehicles',
                        'shipments_count',
                        'utilization_percent',
                        'on_time_percent',
                    ],
                ],
            ],
        ]);

    $series = collect($utilRes->json('data.series'));
    expect($series->count())->toBeGreaterThanOrEqual(4);

    // Two weeks ago: both vehicles operated 2 delivered shipments => 100% utilization & 100% on-time
    $twoWeeksAgoStart = now()->subWeeks(2)->startOfWeek()->toDateString();
    $twoWeeksAgoPoint = $series->firstWhere('week_start', $twoWeeksAgoStart);
    expect($twoWeeksAgoPoint)->not->toBeNull()
        ->and($twoWeeksAgoPoint['active_vehicles'])->toBe(2)
        ->and($twoWeeksAgoPoint['utilization_percent'])->toEqual(100)
        ->and($twoWeeksAgoPoint['on_time_percent'])->toEqual(100);

    // Current week: 1 of 2 vehicles active (cancelled excluded), 1 delivered + 1 delayed => 50% util & 50% on-time
    $currentWeekStart = now()->startOfWeek()->toDateString();
    $currentWeekPoint = $series->firstWhere('week_start', $currentWeekStart);
    expect($currentWeekPoint)->not->toBeNull()
        ->and($currentWeekPoint['active_vehicles'])->toBe(1)
        ->and($currentWeekPoint['utilization_percent'])->toEqual(50)
        ->and($currentWeekPoint['on_time_percent'])->toEqual(50);
});
