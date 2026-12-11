<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class AlertResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'type' => $this->type,
            'severity' => $this->severity?->value ?? $this->severity,
            'message' => $this->message,
            'vehicle_id' => $this->vehicle_id,
            'vehicle_plate' => $this->whenLoaded('vehicle', fn () => $this->vehicle?->plate),
            'shipment_id' => $this->shipment_id,
            'shipment_reference' => $this->whenLoaded('shipment', fn () => $this->shipment?->reference),
            'driver_id' => $this->driver_id,
            'resolved_at' => $this->resolved_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
