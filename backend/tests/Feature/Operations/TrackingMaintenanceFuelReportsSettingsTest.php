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

    // Valid API key -> 201, upserts vehicle_latest_positions, queues batch insert, recalculates progress ~50%
    $this->withHeader('X-GPS-API-Key', config('haulora.gps_ingest_api_key'))
        ->postJson('/api/v1/tracking/positions', [
            'vehicle_id' => $vehicle->id,
            'lat' => 41.0,
            'lng' => -80.0,
            'speed' => 88,
            'heading' => 0,
        ])->assertCreated()
        ->assertJsonPath('data.ingested_count', 1)
        ->assertJsonPath('data.shipment_progress_percent', 50);

    expect($shipment->fresh()->progress_percent)->toBe(50)
        ->and(VehicleLatestPosition::where('vehicle_id', $vehicle->id)->first()?->lat)->toBe(41.0)
        ->and(GpsPosition::where('vehicle_id', $vehicle->id)->count())->toBe(0);

    Queue::assertPushed(StoreGpsPositionsBatchJob::class, function (StoreGpsPositionsBatchJob $job): bool {
        $job->handle();

        return count($job->rows) === 1;
    });

    expect(GpsPosition::where('vehicle_id', $vehicle->id)->count())->toBe(1);
    Event::assertDispatched(VehiclePositionUpdated::class);

    // Live tracking reads from vehicle_latest_positions & history reads from gps_positions
    $admin = User::factory()->withRole(UserRole::Admin)->create();
    Sanctum::actingAs($admin);

    $this->getJson('/api/v1/tracking/vehicles')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.lat', 41);

    $this->getJson("/api/v1/tracking/vehicles/{$vehicle->public_id}/history")
        ->assertOk()
        ->assertJsonCount(1, 'data');

    // Geofence CRUD
    $gf = $this->postJson('/api/v1/geofences', [
        'name' => 'Rotterdam Port Zone',
        'center_lat' => 51.9244,
        'center_lng' => 4.4777,
        'radius_m' => 15000,
    ])->assertCreated();

    $this->deleteJson('/api/v1/geofences/'.$gf->json('data.public_id'))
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

    // Schedule due soon triggers reminders
    $this->postJson('/api/v1/maintenance-schedules', [
        'vehicle_id' => $vehicle->id,
        'type' => 'Brake Inspection',
        'interval_km' => 30000,
        'interval_days' => 180,
        'next_due_km' => 121000,
        'next_due_at' => now()->addDays(5)->toIso8601String(),
    ])->assertCreated();

    $this->getJson('/api/v1/maintenance/reminders')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->getJson('/api/v1/maintenance/calendar')->assertOk();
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

    // Queued CSV & PDF exports
    $csvRes = $this->getJson('/api/v1/reports/driver-ranking/export?format=csv')
        ->assertAccepted()
        ->assertJsonPath('data.status', 'queued');

    $pdfRes = $this->getJson('/api/v1/reports/cost-breakdown/export?format=pdf')
        ->assertAccepted()
        ->assertJsonPath('data.format', 'pdf');

    Queue::assertPushed(GenerateReportExportJob::class, 2);

    // Execute job directly against fake storage to confirm Excel CSV and DomPDF generation succeed
    Storage::fake('local');
    (new GenerateReportExportJob('driver-ranking', 'csv', $csvRes->json('data.file_path'), null, null, $admin->id))
        ->handle(app(ReportService::class));
    (new GenerateReportExportJob('cost-breakdown', 'pdf', $pdfRes->json('data.file_path'), null, null, $admin->id))
        ->handle(app(ReportService::class));

    Storage::disk('local')->assertExists($csvRes->json('data.file_path'));
    Storage::disk('local')->assertExists($pdfRes->json('data.file_path'));

    // Settings company + depots + users role + notification rules
    $this->putJson('/api/v1/settings/company', [
        'company_name' => 'Haulora Global Freight',
        'currency' => 'EUR',
    ])->assertOk()->assertJsonPath('data.currency', 'EUR');

    $targetUser = User::factory()->withRole(UserRole::Driver)->create();
    $this->putJson("/api/v1/users/{$targetUser->public_id}/role", [
        'role' => UserRole::Dispatcher->value,
    ])->assertOk()->assertJsonPath('data.role', 'dispatcher');

    $this->postJson('/api/v1/notification-rules', [
        'event' => 'fuel.anomaly',
        'channel' => 'email',
        'enabled' => true,
    ])->assertCreated();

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
