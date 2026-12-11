<?php

namespace App\Http\Resources;

use App\Enums\DispatchStatus;
use App\Enums\VehicleStatus;
use Illuminate\Http\Request;

class DispatchAssignmentResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        $status = $this->status?->value ?? $this->status;
        $conflictReason = null;

        if ($status !== DispatchStatus::Completed->value) {
            if ($this->relationLoaded('vehicle') && $this->vehicle) {
                $vehStatus = $this->vehicle->status?->value ?? $this->vehicle->status;
                if (in_array($vehStatus, [VehicleStatus::Maintenance->value, VehicleStatus::Offline->value], true)) {
                    $conflictReason = "Vehicle {$this->vehicle->plate} is currently {$vehStatus}.";
                }
            }

            if ($conflictReason === null && $this->relationLoaded('driver') && $this->driver && ! $this->driver->isLicenseValid()) {
                $driverName = $this->driver->relationLoaded('user') ? ($this->driver->user?->name ?? "Driver #{$this->driver->id}") : "Driver #{$this->driver->id}";
                $conflictReason = "Driver {$driverName}'s commercial license is expired.";
            }
        }

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'status' => $status,
            'shipment_id' => $this->shipment_id,
            'shipment' => new ShipmentResource($this->whenLoaded('shipment')),
            'driver_id' => $this->driver_id,
            'driver' => new DriverResource($this->whenLoaded('driver')),
            'vehicle_id' => $this->vehicle_id,
            'vehicle' => new VehicleResource($this->whenLoaded('vehicle')),
            'sent_to_driver_at' => $this->sent_to_driver_at?->toIso8601String(),
            'conflict_reason' => $conflictReason,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
