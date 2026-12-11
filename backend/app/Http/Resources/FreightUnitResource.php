<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class FreightUnitResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'reference' => $this->reference,
            'shipment_id' => $this->shipment_id,
            'description' => $this->description,
            'weight_kg' => $this->weight_kg,
            'pallets' => $this->pallets,
            'route_code' => $this->route_code,
            'status' => $this->status,
            'fragile' => $this->fragile,
            'temperature_controlled' => $this->temperature_controlled,
            'priority' => $this->priority,
            'shipment' => $this->whenLoaded('shipment', fn () => $this->shipment ? [
                'id' => $this->shipment->id,
                'public_id' => $this->shipment->public_id,
                'reference' => $this->shipment->reference,
                'status' => $this->shipment->status?->value ?? $this->shipment->status,
            ] : null),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
