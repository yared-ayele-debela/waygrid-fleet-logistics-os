<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class DriverResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        $daysUntilExpiry = $this->license_expires_at
            ? (int) now()->startOfDay()->diffInDays($this->license_expires_at->startOfDay(), false)
            : null;

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'user_id' => $this->user_id,
            'name' => $this->whenLoaded('user', fn () => $this->user?->name),
            'email' => $this->whenLoaded('user', fn () => $this->user?->email),
            'avatar' => $this->whenLoaded('user', fn () => $this->user?->avatar),
            'depot_id' => $this->depot_id,
            'depot' => new DepotResource($this->whenLoaded('depot')),
            'license_number' => $this->license_number,
            'license_class' => $this->license_class,
            'license_expires_at' => $this->license_expires_at?->toDateString(),
            'license_days_remaining' => $daysUntilExpiry,
            'license_status' => $daysUntilExpiry === null
                ? 'unknown'
                : ($daysUntilExpiry < 0 ? 'expired' : ($daysUntilExpiry <= 30 ? 'expiring_soon' : 'valid')),
            'phone' => $this->phone,
            'status' => $this->status,
            'performance_score' => $this->performance_score,
            'hours_this_week' => $this->hours_this_week,
            'current_vehicle' => $this->whenLoaded('currentVehicle', fn () => $this->currentVehicle ? [
                'id' => $this->currentVehicle->id,
                'public_id' => $this->currentVehicle->public_id,
                'plate' => $this->currentVehicle->plate,
                'model' => "{$this->currentVehicle->make} {$this->currentVehicle->model}",
            ] : null),
            'shipments_count' => $this->whenCounted('shipments'),
            'violations_count' => $this->whenCounted('violations'),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
