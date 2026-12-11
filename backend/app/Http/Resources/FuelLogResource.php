<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class FuelLogResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        $litersPer100Km = $this->distance_km > 0
            ? round(($this->liters / $this->distance_km) * 100, 1)
            : null;
        $costPerKm = $this->distance_km > 0
            ? round($this->cost / $this->distance_km, 2)
            : null;

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'vehicle_id' => $this->vehicle_id,
            'vehicle_plate' => $this->whenLoaded('vehicle', fn () => $this->vehicle?->plate),
            'driver_id' => $this->driver_id,
            'driver_name' => $this->whenLoaded('driver', fn () => $this->driver?->user?->name),
            'liters' => $this->liters,
            'cost' => $this->cost,
            'odometer_km' => $this->odometer_km,
            'distance_km' => $this->distance_km,
            'liters_per_100km' => $litersPer100Km,
            'cost_per_km' => $costPerKm,
            'station' => $this->station,
            'filled_at' => $this->filled_at?->toIso8601String(),
            'is_anomaly' => $this->is_anomaly,
            'anomaly_reason' => $this->anomaly_reason,
        ];
    }
}
