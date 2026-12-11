<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class LoadPlanResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'code' => $this->code,
            'vehicle_id' => $this->vehicle_id,
            'vehicle' => new VehicleResource($this->whenLoaded('vehicle')),
            'shipment_id' => $this->shipment_id,
            'shipment' => new ShipmentResource($this->whenLoaded('shipment')),
            'status' => $this->status?->value ?? $this->status,
            'created_by' => $this->created_by,
            'creator' => $this->whenLoaded('creator', fn () => $this->creator ? [
                'id' => $this->creator->id,
                'name' => $this->creator->name,
            ] : null),
            'assignments' => LoadPlanAssignmentResource::collection($this->whenLoaded('assignments')),
            'assignments_count' => $this->whenCounted('assignments'),
            'total_weight_kg' => $this->whenLoaded(
                'assignments',
                fn () => round((float) $this->assignments->sum(fn ($a) => $a->freightUnit?->weight_kg ?? 0), 2)
            ),
            'loaded_at' => $this->loaded_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
