<?php

namespace App\Services;

use App\Enums\DispatchStatus;
use App\Enums\ShipmentStatus;
use App\Enums\VehicleStatus;
use App\Events\DispatchBoardUpdated;
use App\Events\ShipmentStatusChanged;
use App\Exceptions\DomainConflictException;
use App\Http\Resources\DispatchAssignmentResource;
use App\Jobs\SendDispatchNotificationJob;
use App\Models\DispatchAssignment;
use App\Models\Driver;
use App\Models\Shipment;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class DispatchService
{
    /**
     * Return 4-column Kanban board payload (unassigned, assigned, en_route, completed).
     *
     * @return array<string, mixed>
     */
    public function getBoard(): array
    {
        $assignments = DispatchAssignment::with([
            'shipment' => fn ($q) => $q->with(['origin', 'destination'])->withSum('freightUnits', 'weight_kg'),
            'driver.user',
            'vehicle',
        ])
            ->latest('updated_at')
            ->get();

        $columns = [];
        foreach (DispatchStatus::values() as $status) {
            $columnItems = $assignments->filter(
                fn (DispatchAssignment $item) => ($item->status?->value ?? $item->status) === $status
            )->values();

            $columns[$status] = DispatchAssignmentResource::collection($columnItems)->resolve();
        }

        return [
            'columns' => $columns,
            'counts' => array_map('count', $columns),
        ];
    }

    /**
     * Assign a driver and vehicle to a shipment with full compliance, scheduling conflict checks,
     * and distributed Redis locks to prevent concurrent double-booking.
     */
    public function assign(int $shipmentId, int $driverId, int $vehicleId, User $actor): DispatchAssignment
    {
        $lockSeconds = max(3, (int) config('haulora.cache.locks.dispatch_assign_seconds', 10));
        $waitSeconds = max(0, (int) config('haulora.cache.locks.dispatch_wait_seconds', 3));
        $vehicleLock = Cache::lock("haulora:lock:dispatch:vehicle:{$vehicleId}", $lockSeconds);
        $driverLock = Cache::lock("haulora:lock:dispatch:driver:{$driverId}", $lockSeconds);

        $vehicleAcquired = false;
        $driverAcquired = false;

        try {
            if ($waitSeconds > 0) {
                $vehicleLock->block($waitSeconds);
            } elseif (! $vehicleLock->get()) {
                throw new LockTimeoutException;
            }
            $vehicleAcquired = true;

            if ($waitSeconds > 0) {
                $driverLock->block($waitSeconds);
            } elseif (! $driverLock->get()) {
                throw new LockTimeoutException;
            }
            $driverAcquired = true;

            return $this->performAssignment($shipmentId, $driverId, $vehicleId, $actor);
        } catch (LockTimeoutException) {
            throw new DomainConflictException(
                message: 'This vehicle or driver is currently being assigned by another dispatcher. Please retry.',
                statusCode: 409,
                errorCode: 'DISPATCH_RESOURCE_LOCKED',
            );
        } finally {
            if ($driverAcquired) {
                $driverLock->release();
            }
            if ($vehicleAcquired) {
                $vehicleLock->release();
            }
        }
    }

    private function performAssignment(int $shipmentId, int $driverId, int $vehicleId, User $actor): DispatchAssignment
    {
        $shipment = Shipment::with('freightUnits')->findOrFail($shipmentId);
        $driver = Driver::with('user')->findOrFail($driverId);
        $vehicle = Vehicle::findOrFail($vehicleId);

        $errors = [];

        // 1. Driver license validity check
        if (! $driver->isLicenseValid()) {
            $errors['driver_id'][] = "Driver {$driver->user?->name}'s license ({$driver->license_number}) is expired.";
        }

        // 2. Driver weekly Hours-of-Service limit check
        $weeklyLimit = (float) config('haulora.compliance.driver_weekly_hours_limit', 60.0);
        $estimatedTripHours = ($shipment->scheduled_start && $shipment->scheduled_end)
            ? min(14.0, max(1.0, round($shipment->scheduled_start->diffInMinutes($shipment->scheduled_end) / 60, 1)))
            : 4.0;

        if ($driver->hours_this_week >= $weeklyLimit || ($driver->hours_this_week + $estimatedTripHours) > $weeklyLimit) {
            $errors['driver_id'][] = "Driver {$driver->user?->name} would exceed weekly HOS cap ({$driver->hours_this_week}h + {$estimatedTripHours}h > {$weeklyLimit}h).";
        }

        // 3. Vehicle operational readiness check
        if (in_array($vehicle->status, [VehicleStatus::Maintenance, VehicleStatus::Offline], true)) {
            $errors['vehicle_id'][] = "Vehicle {$vehicle->plate} is currently {$vehicle->status->value} and unavailable for dispatch.";
        }

        // 4. Vehicle payload capacity check
        $shipmentWeight = (float) $shipment->freightUnits->sum('weight_kg');
        if ($shipmentWeight > $vehicle->capacity_kg) {
            $errors['vehicle_id'][] = "Shipment payload ({$shipmentWeight} kg) exceeds vehicle {$vehicle->plate} capacity ({$vehicle->capacity_kg} kg).";
        }

        // 5. Overlapping schedule double-booking checks
        if ($shipment->scheduled_start && $shipment->scheduled_end) {
            $conflictingVehicleShipment = Shipment::query()
                ->where('id', '!=', $shipment->id)
                ->where('vehicle_id', $vehicle->id)
                ->overlappingWindow($shipment->scheduled_start, $shipment->scheduled_end)
                ->first();

            if ($conflictingVehicleShipment) {
                $errors['vehicle_id'][] = "Vehicle {$vehicle->plate} is double-booked with shipment {$conflictingVehicleShipment->reference} on an overlapping schedule window.";
            }

            $conflictingDriverShipment = Shipment::query()
                ->where('id', '!=', $shipment->id)
                ->where('driver_id', $driver->id)
                ->overlappingWindow($shipment->scheduled_start, $shipment->scheduled_end)
                ->first();

            if ($conflictingDriverShipment) {
                $errors['driver_id'][] = "Driver {$driver->user?->name} is double-booked with shipment {$conflictingDriverShipment->reference} on an overlapping schedule window.";
            }
        }

        if ($errors !== []) {
            throw new DomainConflictException(
                message: 'Dispatch conflict detected. Resolve scheduling or compliance issues before assigning.',
                errors: $errors,
                statusCode: 422,
                errorCode: 'DISPATCH_CONFLICT',
            );
        }

        return DB::transaction(function () use ($shipment, $driver, $vehicle, $actor): DispatchAssignment {
            $shipment->update([
                'driver_id' => $driver->id,
                'vehicle_id' => $vehicle->id,
                'dispatcher_id' => $actor->id,
                'status' => $shipment->status === ShipmentStatus::Queued
                    ? ShipmentStatus::Scheduled->value
                    : $shipment->status->value,
            ]);

            $assignment = DispatchAssignment::updateOrCreate(
                ['shipment_id' => $shipment->id],
                [
                    'driver_id' => $driver->id,
                    'vehicle_id' => $vehicle->id,
                    'status' => DispatchStatus::Assigned->value,
                    'sent_to_driver_at' => now(),
                ]
            );

            activity('dispatch')
                ->causedBy($actor)
                ->performedOn($assignment)
                ->withProperties([
                    'shipment' => $shipment->reference,
                    'driver' => $driver->user?->name,
                    'vehicle' => $vehicle->plate,
                ])
                ->log("Dispatched {$shipment->reference} to {$driver->user?->name} on {$vehicle->plate}");

            SendDispatchNotificationJob::dispatch($assignment, 'assigned');
            event(new DispatchBoardUpdated($assignment->fresh(), 'assigned'));

            return $assignment->load(['shipment.origin', 'shipment.destination', 'driver.user', 'vehicle']);
        });
    }

    public function move(DispatchAssignment $assignment, string $targetStatus, User $actor): DispatchAssignment
    {
        return DB::transaction(function () use ($assignment, $targetStatus, $actor): DispatchAssignment {
            $update = ['status' => $targetStatus];

            if ($targetStatus === DispatchStatus::Unassigned->value) {
                $update['driver_id'] = null;
                $update['vehicle_id'] = null;
            }

            $assignment->update($update);

            if ($assignment->shipment) {
                $previousStatus = $assignment->shipment->status instanceof ShipmentStatus
                    ? $assignment->shipment->status->value
                    : (string) $assignment->shipment->status;

                $shipmentStatus = match ($targetStatus) {
                    DispatchStatus::Unassigned->value => ShipmentStatus::Queued->value,
                    DispatchStatus::Assigned->value => ShipmentStatus::Scheduled->value,
                    DispatchStatus::EnRoute->value => ShipmentStatus::InTransit->value,
                    DispatchStatus::Completed->value => ShipmentStatus::Delivered->value,
                    default => $previousStatus,
                };

                $shipmentUpdate = [
                    'status' => $shipmentStatus,
                    'driver_id' => $targetStatus === DispatchStatus::Unassigned->value ? null : $assignment->driver_id,
                    'vehicle_id' => $targetStatus === DispatchStatus::Unassigned->value ? null : $assignment->vehicle_id,
                    'progress_percent' => $targetStatus === DispatchStatus::Completed->value ? 100 : $assignment->shipment->progress_percent,
                ];

                if ($shipmentStatus === ShipmentStatus::InTransit->value && $assignment->shipment->actual_start === null) {
                    $shipmentUpdate['actual_start'] = now();
                }
                if ($shipmentStatus === ShipmentStatus::Delivered->value && $assignment->shipment->actual_end === null) {
                    $shipmentUpdate['actual_end'] = now();
                }

                $assignment->shipment->update($shipmentUpdate);

                if ($previousStatus !== $shipmentStatus) {
                    event(new ShipmentStatusChanged($assignment->shipment->fresh(), $previousStatus, $shipmentStatus));
                }
            }

            activity('dispatch')
                ->causedBy($actor)
                ->performedOn($assignment)
                ->withProperties(['status' => $targetStatus])
                ->log("Moved dispatch {$assignment->public_id} to {$targetStatus}");

            event(new DispatchBoardUpdated($assignment->fresh(), 'moved'));

            return $assignment->fresh()->load(['shipment.origin', 'shipment.destination', 'driver.user', 'vehicle']);
        });
    }

    public function resendToDriver(DispatchAssignment $assignment, User $actor): DispatchAssignment
    {
        if (! $assignment->driver_id) {
            throw new DomainConflictException(
                message: 'Cannot send dispatch instructions because no driver is assigned.',
                errors: ['driver_id' => ['Assign a driver first before sending notifications.']],
                statusCode: 422,
                errorCode: 'NO_DRIVER_ASSIGNED',
            );
        }

        $assignment->update(['sent_to_driver_at' => now()]);

        activity('dispatch')
            ->causedBy($actor)
            ->performedOn($assignment)
            ->log("Resent dispatch instructions for shipment #{$assignment->shipment_id}");

        SendDispatchNotificationJob::dispatch($assignment, 'resent');
        event(new DispatchBoardUpdated($assignment->fresh(), 'resent'));

        return $assignment->fresh()->load(['shipment.origin', 'shipment.destination', 'driver.user', 'vehicle']);
    }
}
