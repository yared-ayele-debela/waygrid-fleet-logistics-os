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
            'recorded_at' => $this->recorded_at?->toIso8601String(),
        ];
    }
}
