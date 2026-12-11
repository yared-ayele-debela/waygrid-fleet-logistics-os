<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class WorkOrderResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'code' => $this->code,
            'vehicle_id' => $this->vehicle_id,
            'vehicle' => $this->whenLoaded('vehicle', fn () => [
                'id' => $this->vehicle->id,
                'public_id' => $this->vehicle->public_id,
                'plate' => $this->vehicle->plate,
                'model' => "{$this->vehicle->make} {$this->vehicle->model}",
            ]),
            'title' => $this->title,
            'category' => $this->category,
            'priority' => $this->priority,
            'status' => $this->status?->value ?? $this->status,
            'cost' => $this->cost,
            'vendor' => $this->vendor,
            'mechanic' => $this->mechanic,
            'notes' => $this->notes,
            'opened_at' => $this->opened_at?->toIso8601String(),
            'scheduled_at' => $this->scheduled_at?->toIso8601String(),
            'closed_at' => $this->closed_at?->toIso8601String(),
        ];
    }
}
