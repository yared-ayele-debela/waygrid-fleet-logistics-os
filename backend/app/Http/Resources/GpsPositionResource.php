<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class GpsPositionResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'vehicle_id' => $this->vehicle_id,
            'lat' => $this->lat,
            'lng' => $this->lng,
            'speed' => $this->speed,
            'heading' => $this->heading,
            'fuel_level_pct' => $this->fuel_level_pct,
            'engine_temp_c' => $this->engine_temp_c,
            'battery_volts' => $this->battery_volts,
            'tire_pressure_psi' => $this->tire_pressure_psi,
            'recorded_at' => $this->recorded_at?->toIso8601String(),
        ];
    }
}
