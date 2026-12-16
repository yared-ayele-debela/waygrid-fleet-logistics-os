<?php

use App\Enums\UserRole;
use App\Models\BayLayout;
use App\Models\FreightUnit;
use App\Models\LoadPlan;
use App\Models\Shipment;
use App\Models\User;
use App\Models\Vehicle;
use Database\Seeders\RolePermissionSeeder;
use Laravel\Sanctum\Sanctum;
use Spatie\Activitylog\Models\Activity;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('enforces bay occupancy, bay max weight, and vehicle capacity rules with 422 errors', function (): void {
    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    Sanctum::actingAs($dispatcher);

    $layout = BayLayout::factory()->withBays(2000)->create(['rows' => 2, 'cols' => 4]);
    $vehicle = Vehicle::factory()->create([
        'bay_layout_id' => $layout->id,
        'capacity_kg' => 3000,
    ]);
    $shipment = Shipment::factory()->create(['vehicle_id' => $vehicle->id]);

    $planRes = $this->postJson('/api/v1/load-plans', [
        'code' => 'C2-11_1',
        'vehicle_id' => $vehicle->id,
        'shipment_id' => $shipment->id,
    ])->assertCreated();

    $planId = $planRes->json('data.public_id');
    $bays = $layout->bays()->orderBy('row')->orderBy('col')->get();

    $unitOk1 = FreightUnit::factory()->create(['shipment_id' => $shipment->id, 'weight_kg' => 1800, 'route_code' => 'NYK-LDN']);
    $unitOk2 = FreightUnit::factory()->create(['shipment_id' => $shipment->id, 'weight_kg' => 1500, 'route_code' => 'NYK-LDN']);
    $unitHeavy = FreightUnit::factory()->create(['shipment_id' => $shipment->id, 'weight_kg' => 2500, 'route_code' => 'NYK-LDN']);

    // 1. Valid assignment to bay A1
    $this->postJson("/api/v1/load-plans/{$planId}/assignments", [
        'freight_unit_id' => $unitOk1->id,
        'bay_id' => $bays[0]->id,
        'sequence' => 1,
    ])->assertCreated()
        ->assertJsonPath('data.bay_code', 'A1');

    // 2. Occupied bay A1 -> 422 BAY_OCCUPIED
    $this->postJson("/api/v1/load-plans/{$planId}/assignments", [
        'freight_unit_id' => $unitOk2->id,
        'bay_id' => $bays[0]->id,
    ])->assertUnprocessable()
        ->assertJsonPath('code', 'BAY_OCCUPIED');

    // 3. Exceeds bay max weight (2500 > 2000) -> 422 BAY_WEIGHT_EXCEEDED
    $this->postJson("/api/v1/load-plans/{$planId}/assignments", [
        'freight_unit_id' => $unitHeavy->id,
        'bay_id' => $bays[1]->id,
    ])->assertUnprocessable()
        ->assertJsonPath('code', 'BAY_WEIGHT_EXCEEDED');

    // 4. Exceeds vehicle max capacity (1800 + 1500 = 3300 > 3000) -> 422 VEHICLE_CAPACITY_EXCEEDED
    $this->postJson("/api/v1/load-plans/{$planId}/assignments", [
        'freight_unit_id' => $unitOk2->id,
        'bay_id' => $bays[1]->id,
    ])->assertUnprocessable()
        ->assertJsonPath('code', 'VEHICLE_CAPACITY_EXCEEDED');
});

it('calculates bay grid, weight balance, duplicates, clears, marks loaded with activity log, and serves Gantt bars', function (): void {
    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();
    Sanctum::actingAs($dispatcher);

    $layout = BayLayout::factory()->withBays(2500)->create(['rows' => 2, 'cols' => 4]);
    $vehicle = Vehicle::factory()->create([
        'bay_layout_id' => $layout->id,
        'capacity_kg' => 20000,
    ]);
    $shipment = Shipment::factory()->create([
        'vehicle_id' => $vehicle->id,
        'scheduled_start' => now()->addHours(2),
        'scheduled_end' => now()->addHours(10),
    ]);

    $plan = LoadPlan::factory()->create([
        'vehicle_id' => $vehicle->id,
        'shipment_id' => $shipment->id,
        'created_by' => $dispatcher->id,
    ]);

    $bays = $layout->bays()->orderBy('row')->orderBy('col')->get();
    $unit1 = FreightUnit::factory()->create(['shipment_id' => $shipment->id, 'weight_kg' => 1600, 'route_code' => 'SLO_BERLIN']);
    $unit2 = FreightUnit::factory()->create(['shipment_id' => $shipment->id, 'weight_kg' => 1600, 'route_code' => 'SLO_BERLIN']);

    $this->postJson("/api/v1/load-plans/{$plan->public_id}/assignments", [
        'freight_unit_id' => $unit1->id,
        'bay_id' => $bays[0]->id, // row 1, col 1 (left/rear)
    ])->assertCreated();

    $this->postJson("/api/v1/load-plans/{$plan->public_id}/assignments", [
        'freight_unit_id' => $unit2->id,
        'bay_id' => $bays[7]->id, // row 2, col 4 (right/front)
    ])->assertCreated();

    // Vehicle bay grid endpoint
    $this->getJson("/api/v1/vehicles/{$vehicle->public_id}/bays")
        ->assertOk()
        ->assertJsonCount(8, 'data.bays')
        ->assertJsonPath('data.active_load_plan_status', 'planning')
        ->assertJsonPath('data.active_load_plan_loaded_at', null)
        ->assertJsonPath('data.bays.0.state', 'occupied')
        ->assertJsonPath('data.bays.0.route_code', 'SLO_BERLIN')
        ->assertJsonPath('data.bays.1.state', 'available');

    // Balance calculation (perfect 50/50 left/right and front/rear)
    $this->getJson("/api/v1/load-plans/{$plan->public_id}/balance")
        ->assertOk()
        ->assertJsonPath('data.total_weight_kg', 3200)
        ->assertJsonPath('data.left_right_balance.left_percent', 50)
        ->assertJsonPath('data.front_rear_balance.front_percent', 50)
        ->assertJsonPath('data.is_balanced', true);

    // Duplicate & clear cloned plan
    $cloneRes = $this->postJson("/api/v1/load-plans/{$plan->public_id}/duplicate")
        ->assertCreated();
    $cloneId = $cloneRes->json('data.public_id');

    $this->postJson("/api/v1/load-plans/{$cloneId}/clear")
        ->assertOk()
        ->assertJsonCount(0, 'data.assignments');

    // Mark original plan loaded -> updates freight units, shipment, and writes activity log
    $this->postJson("/api/v1/load-plans/{$plan->public_id}/mark-loaded")
        ->assertOk()
        ->assertJsonPath('data.status', 'loaded');

    // Vehicle bay grid now reflects loaded status and loaded_at timestamp
    $baysAfterLoad = $this->getJson("/api/v1/vehicles/{$vehicle->public_id}/bays")
        ->assertOk()
        ->assertJsonPath('data.active_load_plan_status', 'loaded');
    expect($baysAfterLoad->json('data.active_load_plan_loaded_at'))->not->toBeNull();

    expect($unit1->fresh()->status)->toBe('loaded')
        ->and($shipment->fresh()->status->value)->toBe('loading')
        ->and(Activity::where('log_name', 'load_plans')->where('subject_id', $plan->id)->exists())->toBeTrue();

    // Vehicle Gantt schedule
    $this->getJson("/api/v1/vehicles/{$vehicle->public_id}/gantt")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.reference', $shipment->reference)
        ->assertJsonPath('data.0.status', 'active');
});
