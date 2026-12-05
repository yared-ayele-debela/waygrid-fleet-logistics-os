<?php

use App\Enums\UserRole;
use App\Enums\VehicleStatus;
use App\Events\DispatchBoardUpdated;
use App\Jobs\SendDispatchNotificationJob;
use App\Models\Driver;
use App\Models\Shipment;
use App\Models\User;
use App\Models\Vehicle;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('detects expired driver license, HOS limit exceeded, and overlapping double-booking conflicts', function (): void {
    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    Sanctum::actingAs($dispatcher);

    $vehicle = Vehicle::factory()->create(['status' => VehicleStatus::Available->value, 'capacity_kg' => 26000]);
    $maintenanceTruck = Vehicle::factory()->create(['status' => VehicleStatus::Maintenance->value]);

    $expiredDriver = Driver::factory()->expiredLicense()->create(['hours_this_week' => 20]);
    $overworkedDriver = Driver::factory()->create(['hours_this_week' => 58]);
    $goodDriver = Driver::factory()->create(['hours_this_week' => 24]);

    $windowStart = now()->addHours(4);
    $windowEnd = now()->addHours(12);

    $shipment1 = Shipment::factory()->create([
        'scheduled_start' => $windowStart,
        'scheduled_end' => $windowEnd,
    ]);
    $shipment2 = Shipment::factory()->create([
        'scheduled_start' => (clone $windowStart)->addHours(2),
        'scheduled_end' => (clone $windowEnd)->addHours(2),
    ]);

    // 1. Expired license -> 422 DISPATCH_CONFLICT
    $this->postJson('/api/v1/dispatch/assign', [
        'shipment_id' => $shipment1->id,
        'driver_id' => $expiredDriver->id,
        'vehicle_id' => $vehicle->id,
    ])->assertUnprocessable()
        ->assertJsonPath('code', 'DISPATCH_CONFLICT')
        ->assertJsonStructure(['errors' => ['driver_id']]);

    // 2. Exceeds weekly HOS limit (58h + 8h > 60h) -> 422
    $this->postJson('/api/v1/dispatch/assign', [
        'shipment_id' => $shipment1->id,
        'driver_id' => $overworkedDriver->id,
        'vehicle_id' => $vehicle->id,
    ])->assertUnprocessable()
        ->assertJsonPath('code', 'DISPATCH_CONFLICT');

    // 3. Maintenance truck -> 422
    $this->postJson('/api/v1/dispatch/assign', [
        'shipment_id' => $shipment1->id,
        'driver_id' => $goodDriver->id,
        'vehicle_id' => $maintenanceTruck->id,
    ])->assertUnprocessable()
        ->assertJsonPath('code', 'DISPATCH_CONFLICT')
        ->assertJsonStructure(['errors' => ['vehicle_id']]);

    // 4. Valid assign succeeds, queues notification job, and broadcasts event
    Queue::fake();
    Event::fake([DispatchBoardUpdated::class]);

    $assigned = $this->postJson('/api/v1/dispatch/assign', [
        'shipment_id' => $shipment1->id,
        'driver_id' => $goodDriver->id,
        'vehicle_id' => $vehicle->id,
    ])->assertOk()
        ->assertJsonPath('data.status', 'assigned');

    Queue::assertPushed(SendDispatchNotificationJob::class);
    Event::assertDispatched(DispatchBoardUpdated::class);

    // 5. Overlapping schedule double-booking for same vehicle and driver -> 422
    $this->postJson('/api/v1/dispatch/assign', [
        'shipment_id' => $shipment2->id,
        'driver_id' => $goodDriver->id,
        'vehicle_id' => $vehicle->id,
    ])->assertUnprocessable()
        ->assertJsonPath('code', 'DISPATCH_CONFLICT')
        ->assertJsonStructure(['errors' => ['vehicle_id', 'driver_id']]);

    // 6. Kanban board returns all 4 columns, move works, resend-to-driver queues notification
    $dispatchPublicId = $assigned->json('data.public_id');

    $this->getJson('/api/v1/dispatch/board')
        ->assertOk()
        ->assertJsonStructure([
            'data' => [
                'columns' => ['unassigned', 'assigned', 'en_route', 'completed'],
                'counts',
            ],
        ])
        ->assertJsonPath('data.counts.assigned', 1);

    $this->patchJson("/api/v1/dispatch/{$dispatchPublicId}/move", [
        'status' => 'en_route',
    ])->assertOk()
        ->assertJsonPath('data.status', 'en_route');

    $this->postJson("/api/v1/dispatch/{$dispatchPublicId}/resend-to-driver")
        ->assertOk();

    Queue::assertPushed(SendDispatchNotificationJob::class, 2);
});
