<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class VehicleResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        $nextSchedule = $this->relationLoaded('maintenanceSchedules')
            ? $this->maintenanceSchedules->sortBy('next_due_at')->first()
            : null;

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'plate' => $this->plate,
            'make' => $this->make,
            'model' => $this->model,
            'type' => $this->type,
            'capacity_kg' => $this->capacity_kg,
            'pallet_capacity' => $this->pallet_capacity,
            'bay_layout_id' => $this->bay_layout_id,
            'status' => $this->status?->value ?? $this->status,
            'odometer_km' => $this->odometer_km,
            'next_service_km' => $nextSchedule?->next_due_km,
            'next_service_date' => $nextSchedule?->next_due_at?->toDateString(),
            'vin' => $this->vin,
            'year' => $this->year,
            'fuel_type' => $this->fuel_type,
            'depot_id' => $this->depot_id,
            'depot' => new DepotResource($this->whenLoaded('depot')),
            'current_driver_id' => $this->current_driver_id,
            'current_driver' => new DriverResource($this->whenLoaded('currentDriver')),
            'latest_position' => new GpsPositionResource($this->whenLoaded('latestPosition')),
            'documents' => VehicleDocumentResource::collection($this->whenLoaded('documents')),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
