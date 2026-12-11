<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class GeofenceResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'name' => $this->name,
            'type' => $this->type,
            'center_lat' => $this->center_lat,
            'center_lng' => $this->center_lng,
            'radius_m' => $this->radius_m,
            'color' => $this->color,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
