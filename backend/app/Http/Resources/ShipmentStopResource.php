<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class ShipmentStopResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'shipment_id' => $this->shipment_id,
            'sequence' => (int) $this->sequence,
            'type' => $this->type,
            'location_id' => $this->location_id,
            'name' => $this->name,
            'address' => $this->address,
            'city' => $this->city,
            'country' => $this->country,
            'lat' => $this->lat,
            'lng' => $this->lng,
            'status' => $this->status,
            'planned_arrival_at' => $this->planned_arrival_at?->toIso8601String(),
            'planned_departure_at' => $this->planned_departure_at?->toIso8601String(),
            'actual_arrival_at' => $this->actual_arrival_at?->toIso8601String(),
            'actual_departure_at' => $this->actual_departure_at?->toIso8601String(),
            'notes' => $this->notes,
        ];
    }
}
