<?php

use App\Enums\UserRole;
use App\Enums\VehicleStatus;
use App\Models\Depot;
use App\Models\Driver;
use App\Models\DriverViolation;
use App\Models\User;
use App\Models\Vehicle;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('enforces role permissions on vehicle creation and deletion', function (): void {
    $depot = Depot::factory()->create();
    $driverUser = User::factory()->withRole(UserRole::Driver)->create();
    $fleetManager = User::factory()->withRole(UserRole::FleetManager)->create();
    $admin = User::factory()->withRole(UserRole::Admin)->create();

    $payload = [
        'plate' => 'NL-999-AA',
        'make' => 'Volvo',
        'model' => 'FH16 Aero',
        'type' => 'Semi-Truck',
        'capacity_kg' => 26000,
        'pallet_capacity' => 33,
        'depot_id' => $depot->id,
        'vin' => 'HL2026TEST000001',
        'year' => 2026,
    ];

    // Driver cannot create vehicles (403)
    Sanctum::actingAs($driverUser);
    $this->postJson('/api/v1/vehicles', $payload)
        ->assertForbidden()
        ->assertJsonPath('code', 'FORBIDDEN');

    // Fleet manager can create and update, but cannot delete (403)
    Sanctum::actingAs($fleetManager);
    $created = $this->postJson('/api/v1/vehicles', $payload)
        ->assertCreated()
        ->assertJsonPath('data.plate', 'NL-999-AA');

    $publicId = $created->json('data.public_id');

    $this->deleteJson("/api/v1/vehicles/{$publicId}")
        ->assertForbidden();

    // Admin can delete (soft delete)
    Sanctum::actingAs($admin);
    $this->deleteJson("/api/v1/vehicles/{$publicId}")
        ->assertNoContent();

    expect(Vehicle::withTrashed()->where('public_id', $publicId)->first()?->trashed())->toBeTrue();
});

it('filters, searches, sorts, and paginates vehicles and manages vehicle documents', function (): void {
    $admin = User::factory()->withRole(UserRole::Admin)->create();
    Sanctum::actingAs($admin);

    $depot = Depot::factory()->create(['region' => 'EU']);
    Vehicle::factory()->create(['plate' => 'DE-101-ZZ', 'status' => VehicleStatus::InTransit->value, 'depot_id' => $depot->id]);
    $target = Vehicle::factory()->create(['plate' => 'NL-202-AA', 'status' => VehicleStatus::Available->value, 'depot_id' => $depot->id]);

    $this->getJson('/api/v1/vehicles?filter[status]=available&q=NL-202&sort=plate&per_page=10')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.plate', 'NL-202-AA')
        ->assertJsonStructure(['data', 'meta' => ['total', 'per_page'], 'links']);

    $this->postJson("/api/v1/vehicles/{$target->public_id}/documents", [
        'type' => 'Insurance',
        'name' => 'Cargo Policy 2027',
        'file_path' => 'documents/nl_202_policy.pdf',
        'expires_at' => now()->addDays(15)->toDateString(),
    ])->assertCreated()
        ->assertJsonPath('data.expiry_state', 'expiring_soon');

    $this->getJson("/api/v1/vehicles/{$target->public_id}/documents")
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->getJson("/api/v1/vehicles/{$target->public_id}/telemetry")
        ->assertOk()
        ->assertJsonPath('data.plate', 'NL-202-AA');
});

it('creates drivers and returns hours-of-service and violations endpoints', function (): void {
    $fleetManager = User::factory()->withRole(UserRole::FleetManager)->create();
    Sanctum::actingAs($fleetManager);

    $depot = Depot::factory()->create();

    $res = $this->postJson('/api/v1/drivers', [
        'name' => 'Elena Test Driver',
        'email' => 'elena.driver@haulora.io',
        'depot_id' => $depot->id,
        'license_number' => 'EU-NL-990123',
        'license_class' => 'CE',
        'license_expires_at' => now()->addYear()->toDateString(),
        'phone' => '+3165550192',
        'hours_this_week' => 36.5,
    ])->assertCreated()
        ->assertJsonPath('data.license_status', 'valid');

    $driverId = $res->json('data.id');
    $driver = Driver::findOrFail($driverId);

    DriverViolation::create([
        'driver_id' => $driver->id,
        'type' => 'Speeding',
        'severity' => 'medium',
        'description' => '92 km/h in 80 km/h commercial zone.',
        'occurred_at' => now()->subDays(2),
    ]);

    $this->getJson("/api/v1/drivers/{$driver->public_id}/hours-of-service")
        ->assertOk()
        ->assertJsonPath('data.hours_this_week', 36.5)
        ->assertJsonPath('data.is_compliant', true)
        ->assertJsonCount(7, 'data.daily_breakdown');

    $this->getJson("/api/v1/drivers/{$driver->public_id}/violations")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.type', 'Speeding');
});

it('uploads and downloads real multipart vehicle compliance documents', function (): void {
    Storage::fake('public');

    $admin = User::factory()->withRole(UserRole::Admin)->create();
    Sanctum::actingAs($admin);

    $vehicle = Vehicle::factory()->create();
    $pdf = UploadedFile::fake()->create('cargo-insurance-2027.pdf', 128, 'application/pdf');

    $uploadRes = $this->post("/api/v1/vehicles/{$vehicle->id}/documents", [
        'type' => 'Insurance',
        'name' => 'Cargo Insurance 2027',
        'expires_at' => now()->addMonths(6)->toDateString(),
        'file' => $pdf,
    ], ['Accept' => 'application/json'])
        ->assertCreated()
        ->assertJsonPath('data.has_file', true);

    $docId = $uploadRes->json('data.id');
    $storedPath = $uploadRes->json('data.file_path');

    expect($uploadRes->json('data.file_url'))->not->toBeNull();
    expect($uploadRes->json('data.download_url'))->toContain("/api/v1/vehicles/{$vehicle->id}/documents/{$docId}/download");
    Storage::disk('public')->assertExists($storedPath);

    $this->get("/api/v1/vehicles/{$vehicle->id}/documents/{$docId}/download")
        ->assertOk()
        ->assertHeader('content-disposition');
});

it('supports server-side license_status filtering and name sorting on drivers', function (): void {
    $admin = User::factory()->withRole(UserRole::Admin)->create();
    Sanctum::actingAs($admin);

    $userB = User::factory()->withRole(UserRole::Driver)->create(['name' => 'Zara Driver']);
    $userA = User::factory()->withRole(UserRole::Driver)->create(['name' => 'Adam Driver']);

    Driver::factory()->create([
        'user_id' => $userB->id,
        'license_expires_at' => now()->subDays(10)->toDateString(),
    ]);
    Driver::factory()->create([
        'user_id' => $userA->id,
        'license_expires_at' => now()->addMonths(8)->toDateString(),
    ]);

    $this->getJson('/api/v1/drivers?filter[license_status]=expired')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Zara Driver');

    $this->getJson('/api/v1/drivers?sort=name&per_page=10')
        ->assertOk()
        ->assertJsonPath('data.0.name', 'Adam Driver')
        ->assertJsonPath('data.1.name', 'Zara Driver');
});
