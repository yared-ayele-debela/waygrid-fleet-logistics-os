<?php

namespace App\Services;

use App\Enums\LoadPlanStatus;
use App\Enums\ShipmentStatus;
use App\Enums\VehicleStatus;
use App\Exceptions\DomainConflictException;
use App\Models\Bay;
use App\Models\FreightUnit;
use App\Models\LoadPlan;
use App\Models\LoadPlanAssignment;
use App\Models\Shipment;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class LoadPlanningService
{
    /**
     * Return vehicle bay layout grid with live occupancy, weight, and route metadata.
     *
     * @return array<string, mixed>
     */
    public function getVehicleBays(Vehicle $vehicle, ?int $loadPlanId = null): array
    {
        $vehicle->loadMissing('bayLayout.bays');

        $activePlan = $loadPlanId
            ? LoadPlan::with(['assignments.freightUnit', 'assignments.bay'])
                ->where('vehicle_id', $vehicle->id)
                ->find($loadPlanId)
            : LoadPlan::with(['assignments.freightUnit', 'assignments.bay'])
                ->where('vehicle_id', $vehicle->id)
                ->latest('updated_at')
                ->first();

        $assignmentsByBay = $activePlan
            ? $activePlan->assignments->keyBy('bay_id')
            : collect();

        $layout = $vehicle->bayLayout;
        $bays = ($layout?->bays ?? collect())->map(function (Bay $bay) use ($assignmentsByBay): array {
            /** @var LoadPlanAssignment|null $assignment */
            $assignment = $assignmentsByBay->get($bay->id);
            $unit = $assignment?->freightUnit;

            return [
                'id' => $bay->id,
                'code' => $bay->code,
                'row' => $bay->row,
                'col' => $bay->col,
                'max_weight_kg' => $bay->max_weight_kg,
                'state' => $assignment ? 'occupied' : 'available',
                'weight_kg' => $unit ? $unit->weight_kg : 0.0,
                'utilization_percent' => $bay->max_weight_kg > 0 && $unit
                    ? round(($unit->weight_kg / $bay->max_weight_kg) * 100, 1)
                    : 0.0,
                'route_code' => $unit?->route_code,
                'assignment' => $assignment ? [
                    'id' => $assignment->id,
                    'sequence' => $assignment->sequence,
                    'freight_unit_id' => $assignment->freight_unit_id,
                    'reference' => $unit?->reference,
                    'description' => $unit?->description,
                    'weight_kg' => $unit?->weight_kg,
                    'pallets' => $unit?->pallets,
                    'route_code' => $unit?->route_code,
                    'priority' => $unit?->priority,
                ] : null,
            ];
        })->values()->all();

        return [
            'vehicle' => [
                'id' => $vehicle->id,
                'public_id' => $vehicle->public_id,
                'plate' => $vehicle->plate,
                'make' => $vehicle->make,
                'model' => $vehicle->model,
                'capacity_kg' => $vehicle->capacity_kg,
                'pallet_capacity' => $vehicle->pallet_capacity,
            ],
            'layout' => $layout ? [
                'id' => $layout->id,
                'name' => $layout->name,
                'rows' => $layout->rows,
                'cols' => $layout->cols,
            ] : null,
            'active_load_plan_id' => $activePlan?->id,
            'active_load_plan_public_id' => $activePlan?->public_id,
            'active_load_plan_code' => $activePlan?->code,
            'active_load_plan_status' => $activePlan?->status instanceof LoadPlanStatus
                ? $activePlan->status->value
                : $activePlan?->status,
            'active_load_plan_loaded_at' => $activePlan?->loaded_at?->toIso8601String(),
            'bays' => $bays,
        ];
    }

    public function create(array $data, User $actor): LoadPlan
    {
        $code = $data['code'] ?? sprintf('C%d-%02d_%d', random_int(1, 4), random_int(10, 99), random_int(1, 9));

        $plan = LoadPlan::create([
            'code' => strtoupper($code),
            'vehicle_id' => $data['vehicle_id'],
            'shipment_id' => $data['shipment_id'] ?? null,
            'status' => LoadPlanStatus::Planning->value,
            'created_by' => $actor->id,
        ]);

        activity('load_plans')
            ->causedBy($actor)
            ->performedOn($plan)
            ->log("Created load plan {$plan->code}");

        return $plan->load(['vehicle', 'shipment', 'creator', 'assignments.bay', 'assignments.freightUnit']);
    }

    /**
     * Assign a freight unit to a specific bay while enforcing all safety & weight constraints.
     */
    public function assignFreightUnit(LoadPlan $plan, int $freightUnitId, int $bayId, ?int $sequence, User $actor): LoadPlanAssignment
    {
        if ($plan->status === LoadPlanStatus::Loaded) {
            throw new DomainConflictException(
                message: 'Cannot modify assignments on a load plan that is already marked loaded.',
                errors: ['load_plan' => ['Load plan is locked because it has already been loaded.']],
                statusCode: 422,
                errorCode: 'LOAD_PLAN_LOCKED',
            );
        }

        $plan->loadMissing(['vehicle.bayLayout', 'assignments.freightUnit']);
        $vehicle = $plan->vehicle;
        $bay = Bay::findOrFail($bayId);
        $unit = FreightUnit::findOrFail($freightUnitId);

        if ($vehicle->bay_layout_id !== null && $bay->bay_layout_id !== $vehicle->bay_layout_id) {
            throw new DomainConflictException(
                message: "Bay {$bay->code} does not belong to vehicle {$vehicle->plate}'s bay layout.",
                errors: ['bay_id' => ["Bay {$bay->code} is not part of this vehicle layout."]],
                statusCode: 422,
                errorCode: 'INVALID_BAY_FOR_VEHICLE',
            );
        }

        // Rule 1: Cannot assign to an occupied bay
        if ($plan->assignments()->where('bay_id', $bay->id)->exists()) {
            throw new DomainConflictException(
                message: "Bay {$bay->code} is already occupied in load plan {$plan->code}.",
                errors: ['bay_id' => ["Bay {$bay->code} is already occupied."]],
                statusCode: 422,
                errorCode: 'BAY_OCCUPIED',
            );
        }

        // Rule 2: Cannot assign same freight unit twice in one plan
        if ($plan->assignments()->where('freight_unit_id', $unit->id)->exists()) {
            throw new DomainConflictException(
                message: "Freight unit {$unit->reference} is already assigned in load plan {$plan->code}.",
                errors: ['freight_unit_id' => ['Freight unit is already assigned to a bay.']],
                statusCode: 422,
                errorCode: 'UNIT_ALREADY_ASSIGNED',
            );
        }

        // Rule 3: Cannot exceed bay max weight
        if ($unit->weight_kg > $bay->max_weight_kg) {
            throw new DomainConflictException(
                message: "Freight unit ({$unit->weight_kg} kg) exceeds bay {$bay->code} max weight ({$bay->max_weight_kg} kg).",
                errors: [
                    'weight_kg' => ["Bay {$bay->code} limit is {$bay->max_weight_kg} kg; freight unit weighs {$unit->weight_kg} kg."],
                ],
                statusCode: 422,
                errorCode: 'BAY_WEIGHT_EXCEEDED',
            );
        }

        // Rule 4: Cannot exceed total vehicle capacity
        $currentTotalWeight = (float) $plan->assignments->sum(fn (LoadPlanAssignment $a) => $a->freightUnit?->weight_kg ?? 0);
        $projectedWeight = $currentTotalWeight + $unit->weight_kg;

        if ($projectedWeight > $vehicle->capacity_kg) {
            throw new DomainConflictException(
                message: "Projected payload ({$projectedWeight} kg) exceeds vehicle {$vehicle->plate} capacity ({$vehicle->capacity_kg} kg).",
                errors: [
                    'vehicle_capacity' => ["Vehicle capacity is {$vehicle->capacity_kg} kg; adding {$unit->weight_kg} kg brings total to {$projectedWeight} kg."],
                ],
                statusCode: 422,
                errorCode: 'VEHICLE_CAPACITY_EXCEEDED',
            );
        }

        return DB::transaction(function () use ($plan, $unit, $bay, $sequence, $actor): LoadPlanAssignment {
            $nextSeq = $sequence ?? (((int) $plan->assignments()->max('sequence')) + 1);

            $assignment = $plan->assignments()->create([
                'freight_unit_id' => $unit->id,
                'bay_id' => $bay->id,
                'sequence' => $nextSeq,
            ]);

            $unit->update(['status' => 'planned']);

            activity('load_plans')
                ->causedBy($actor)
                ->performedOn($plan)
                ->withProperties(['bay' => $bay->code, 'freight_unit' => $unit->reference])
                ->log("Assigned unit {$unit->reference} to bay {$bay->code} on plan {$plan->code}");

            return $assignment->load(['bay', 'freightUnit']);
        });
    }

    public function removeAssignment(LoadPlan $plan, LoadPlanAssignment $assignment, User $actor): void
    {
        if ($plan->status === LoadPlanStatus::Loaded) {
            throw new DomainConflictException(
                message: 'Cannot remove assignments from a load plan already marked loaded.',
                errors: ['load_plan' => ['Load plan is locked.']],
                statusCode: 422,
                errorCode: 'LOAD_PLAN_LOCKED',
            );
        }

        DB::transaction(function () use ($plan, $assignment, $actor): void {
            $unit = $assignment->freightUnit;
            $bayCode = $assignment->bay?->code;
            $assignment->delete();

            if ($unit) {
                $unit->update(['status' => 'unassigned']);
            }

            activity('load_plans')
                ->causedBy($actor)
                ->performedOn($plan)
                ->withProperties(['bay' => $bayCode])
                ->log("Unloaded bay {$bayCode} on plan {$plan->code}");
        });
    }

    public function clear(LoadPlan $plan, User $actor): LoadPlan
    {
        if ($plan->status === LoadPlanStatus::Loaded) {
            throw new DomainConflictException(
                message: 'Cannot clear a load plan already marked loaded.',
                errors: ['load_plan' => ['Load plan is locked.']],
                statusCode: 422,
                errorCode: 'LOAD_PLAN_LOCKED',
            );
        }

        return DB::transaction(function () use ($plan, $actor): LoadPlan {
            $unitIds = $plan->assignments()->pluck('freight_unit_id');
            $plan->assignments()->delete();

            if ($unitIds->isNotEmpty()) {
                FreightUnit::whereIn('id', $unitIds)->update(['status' => 'unassigned']);
            }

            activity('load_plans')
                ->causedBy($actor)
                ->performedOn($plan)
                ->log("Cleared all bay assignments from plan {$plan->code}");

            return $plan->fresh()->load(['vehicle', 'shipment', 'assignments.bay', 'assignments.freightUnit']);
        });
    }

    public function duplicate(LoadPlan $plan, User $actor, ?int $targetVehicleId = null): LoadPlan
    {
        return DB::transaction(function () use ($plan, $actor, $targetVehicleId): LoadPlan {
            $plan->loadMissing(['assignments.bay', 'vehicle.bayLayout']);
            $targetVehicle = $targetVehicleId ? Vehicle::with('bayLayout.bays')->findOrFail($targetVehicleId) : $plan->vehicle;

            $cloneCode = sprintf('%s-COPY-%02d', substr($plan->code, 0, 24), random_int(10, 99));
            $clone = LoadPlan::create([
                'code' => strtoupper($cloneCode),
                'vehicle_id' => $targetVehicle->id,
                'shipment_id' => $plan->shipment_id,
                'status' => LoadPlanStatus::Planning->value,
                'created_by' => $actor->id,
            ]);

            $targetBaysByCode = ($targetVehicle->bayLayout?->bays ?? collect())->keyBy('code');

            foreach ($plan->assignments as $assignment) {
                $bayCode = $assignment->bay?->code;
                $targetBay = $bayCode ? $targetBaysByCode->get($bayCode) : null;

                if ($targetBay) {
                    $clone->assignments()->create([
                        'freight_unit_id' => $assignment->freight_unit_id,
                        'bay_id' => $targetBay->id,
                        'sequence' => $assignment->sequence,
                    ]);
                }
            }

            activity('load_plans')
                ->causedBy($actor)
                ->performedOn($clone)
                ->withProperties(['duplicated_from' => $plan->code])
                ->log("Duplicated load plan {$plan->code} to {$clone->code}");

            return $clone->load(['vehicle', 'shipment', 'creator', 'assignments.bay', 'assignments.freightUnit']);
        });
    }

    /**
     * Mark plan as loaded, update all assigned freight units + shipment status, and write activity log.
     */
    public function markLoaded(LoadPlan $plan, User $actor): LoadPlan
    {
        $plan->loadMissing(['assignments.freightUnit', 'shipment', 'vehicle']);

        if ($plan->assignments->isEmpty()) {
            throw new DomainConflictException(
                message: 'Cannot mark an empty load plan as loaded.',
                errors: ['assignments' => ['Assign at least one freight unit before marking loaded.']],
                statusCode: 422,
                errorCode: 'EMPTY_LOAD_PLAN',
            );
        }

        return DB::transaction(function () use ($plan, $actor): LoadPlan {
            $plan->update([
                'status' => LoadPlanStatus::Loaded->value,
                'loaded_at' => now(),
            ]);

            $unitIds = $plan->assignments->pluck('freight_unit_id');
            FreightUnit::whereIn('id', $unitIds)->update(['status' => 'loaded']);

            if ($plan->shipment) {
                $plan->shipment->update([
                    'status' => ShipmentStatus::Loading->value,
                    'progress_percent' => max(20, $plan->shipment->progress_percent),
                ]);
            }

            if ($plan->vehicle) {
                $plan->vehicle->update(['status' => VehicleStatus::Loading->value]);
            }

            activity('load_plans')
                ->causedBy($actor)
                ->performedOn($plan)
                ->withProperties([
                    'unit_count' => $unitIds->count(),
                    'shipment_id' => $plan->shipment_id,
                    'vehicle_plate' => $plan->vehicle?->plate,
                ])
                ->log("Marked load plan {$plan->code} as loaded ({$unitIds->count()} units)");

            return $plan->fresh()->load(['vehicle', 'shipment', 'creator', 'assignments.bay', 'assignments.freightUnit']);
        });
    }

    /**
     * Compute weight balance metrics (left/right & front/rear %) and overload warnings.
     *
     * @return array<string, mixed>
     */
    public function getBalance(LoadPlan $plan): array
    {
        $plan->loadMissing(['vehicle.bayLayout', 'assignments.bay', 'assignments.freightUnit']);

        $vehicle = $plan->vehicle;
        $rows = max(1, (int) ($vehicle->bayLayout?->rows ?? 2));
        $cols = max(1, (int) ($vehicle->bayLayout?->cols ?? 5));

        $rowMid = ($rows + 1) / 2;
        $colMid = ($cols + 1) / 2;

        $totalWeight = 0.0;
        $leftWeight = 0.0;
        $rightWeight = 0.0;
        $frontWeight = 0.0;
        $rearWeight = 0.0;
        $warnings = [];

        foreach ($plan->assignments as $assignment) {
            $bay = $assignment->bay;
            $unit = $assignment->freightUnit;
            if (! $bay || ! $unit) {
                continue;
            }

            $weight = (float) $unit->weight_kg;
            $totalWeight += $weight;

            if ($bay->row < $rowMid) {
                $leftWeight += $weight;
            } elseif ($bay->row > $rowMid) {
                $rightWeight += $weight;
            } else {
                $leftWeight += $weight / 2;
                $rightWeight += $weight / 2;
            }

            if ($bay->col <= $colMid) {
                $rearWeight += $weight;
            } else {
                $frontWeight += $weight;
            }

            if ($weight > $bay->max_weight_kg) {
                $warnings[] = "Bay {$bay->code} exceeds max weight ({$weight} kg / {$bay->max_weight_kg} kg).";
            }
        }

        $capacityKg = (float) $vehicle->capacity_kg;
        $capacityUsedPct = $capacityKg > 0 ? round(($totalWeight / $capacityKg) * 100, 1) : 0.0;

        $leftPct = $totalWeight > 0 ? round(($leftWeight / $totalWeight) * 100, 1) : 50.0;
        $rightPct = round(100 - $leftPct, 1);
        $rearPct = $totalWeight > 0 ? round(($rearWeight / $totalWeight) * 100, 1) : 50.0;
        $frontPct = round(100 - $rearPct, 1);

        if ($totalWeight > $capacityKg) {
            $warnings[] = "Total load ({$totalWeight} kg) exceeds vehicle capacity ({$capacityKg} kg).";
        }
        if ($totalWeight > 0 && ($leftPct > 65 || $rightPct > 65)) {
            $warnings[] = "Lateral imbalance detected ({$leftPct}% Left / {$rightPct}% Right).";
        }
        if ($totalWeight > 0 && ($frontPct > 65 || $rearPct > 65)) {
            $warnings[] = "Axle weight imbalance detected ({$rearPct}% Rear / {$frontPct}% Front).";
        }

        return [
            'load_plan_id' => $plan->id,
            'public_id' => $plan->public_id,
            'code' => $plan->code,
            'total_weight_kg' => round($totalWeight, 2),
            'vehicle_capacity_kg' => $capacityKg,
            'capacity_used_percent' => $capacityUsedPct,
            'left_right_balance' => [
                'left_kg' => round($leftWeight, 2),
                'right_kg' => round($rightWeight, 2),
                'left_percent' => $leftPct,
                'right_percent' => $rightPct,
            ],
            'front_rear_balance' => [
                'front_kg' => round($frontWeight, 2),
                'rear_kg' => round($rearWeight, 2),
                'front_percent' => $frontPct,
                'rear_percent' => $rearPct,
            ],
            'is_balanced' => $warnings === [],
            'warnings' => $warnings,
        ];
    }

    /**
     * Return Gantt schedule bars for a vehicle within an optional [from, to] date window.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getVehicleGantt(Vehicle $vehicle, ?string $from = null, ?string $to = null): array
    {
        $fromDate = $from ? Carbon::parse($from) : now()->subDays(3)->startOfDay();
        $toDate = $to ? Carbon::parse($to) : now()->addDays(10)->endOfDay();

        $shipments = Shipment::with(['origin', 'destination'])
            ->where('vehicle_id', $vehicle->id)
            ->where(function ($q) use ($fromDate, $toDate): void {
                $q->where('scheduled_start', '<=', $toDate)
                    ->where('scheduled_end', '>=', $fromDate);
            })
            ->orderBy('scheduled_start')
            ->get();

        return $shipments->map(function (Shipment $s): array {
            $statusVal = $s->status instanceof ShipmentStatus ? $s->status->value : (string) $s->status;
            $ganttStatus = match ($statusVal) {
                ShipmentStatus::InTransit->value, ShipmentStatus::Loading->value, ShipmentStatus::Delayed->value => 'active',
                ShipmentStatus::Delivered->value => 'completed',
                default => 'scheduled',
            };

            return [
                'id' => $s->id,
                'public_id' => $s->public_id,
                'reference' => $s->reference,
                'label' => sprintf('%s → %s', $s->origin?->city ?? 'Origin', $s->destination?->city ?? 'Destination'),
                'customer' => $s->customer_name,
                'start' => $s->scheduled_start?->toIso8601String(),
                'end' => $s->scheduled_end?->toIso8601String(),
                'status' => $ganttStatus,
                'shipment_status' => $statusVal,
                'progress_percent' => $s->progress_percent,
            ];
        })->values()->all();
    }
}
