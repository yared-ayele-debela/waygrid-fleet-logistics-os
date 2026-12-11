<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class DriverViolationResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'driver_id' => $this->driver_id,
            'type' => $this->type,
            'severity' => $this->severity,
            'description' => $this->description,
            'occurred_at' => $this->occurred_at?->toIso8601String(),
            'resolved_at' => $this->resolved_at?->toIso8601String(),
            'is_resolved' => $this->resolved_at !== null,
        ];
    }
}
