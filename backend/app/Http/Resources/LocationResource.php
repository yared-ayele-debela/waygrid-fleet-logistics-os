<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class LocationResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'name' => $this->name,
            'address' => $this->address,
            'city' => $this->city,
            'country' => $this->country,
            'region' => $this->region,
            'lat' => $this->lat,
            'lng' => $this->lng,
            'type' => $this->type,
        ];
    }
}
