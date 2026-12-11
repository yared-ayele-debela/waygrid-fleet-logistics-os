<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class ShipmentResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'reference' => $this->reference,
            'customer_name' => $this->customer_name,
            'status' => $this->status?->value ?? $this->status,
            'progress_percent' => $this->progress_percent,
            'distance_km' => $this->distance_km,
            'revenue' => $this->revenue,
            'notes' => $this->notes,
            'origin' => new LocationResource($this->whenLoaded('origin')),
            'destination' => new LocationResource($this->whenLoaded('destination')),
            'vehicle' => new VehicleResource($this->whenLoaded('vehicle')),
            'driver' => new DriverResource($this->whenLoaded('driver')),
            'dispatcher' => $this->whenLoaded('dispatcher', fn () => $this->dispatcher ? [
                'id' => $this->dispatcher->id,
                'public_id' => $this->dispatcher->public_id,
                'name' => $this->dispatcher->name,
            ] : null),
            'freight_units' => FreightUnitResource::collection($this->whenLoaded('freightUnits')),
            'freight_units_count' => $this->whenCounted('freightUnits'),
            'total_weight_kg' => $this->relationLoaded('freightUnits')
                ? round((float) $this->freightUnits->sum('weight_kg'), 2)
                : (isset($this->freight_units_sum_weight_kg)
                    ? round((float) $this->freight_units_sum_weight_kg, 2)
                    : 0.0),
            'documents' => ShipmentDocumentResource::collection($this->whenLoaded('documents')),
            'proof_of_delivery' => new ProofOfDeliveryResource($this->whenLoaded('proofOfDelivery')),
            'tracking_link' => new ShipmentTrackingLinkResource($this->whenLoaded('activeTrackingLink')),
            'stops' => ShipmentStopResource::collection($this->whenLoaded('stops')),
            'scheduled_start' => $this->scheduled_start?->toIso8601String(),
            'scheduled_end' => $this->scheduled_end?->toIso8601String(),
            'actual_start' => $this->actual_start?->toIso8601String(),
            'actual_end' => $this->actual_end?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
