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

        $attributes = $this->resource->getAttributes();
        $hasDeliveryCounts = array_key_exists('delivered_shipments_count', $attributes)
            || array_key_exists('delayed_shipments_count', $attributes);
        $deliveredCount = (int) ($this->delivered_shipments_count ?? 0);
        $delayedCount = (int) ($this->delayed_shipments_count ?? 0);
        $evaluatedCount = $deliveredCount + $delayedCount;
        $onTimeRate = $hasDeliveryCounts
            ? ($evaluatedCount > 0 ? round(($deliveredCount / $evaluatedCount) * 100, 1) : 100.0)
            : null;

        $hasTotalKm = array_key_exists('total_distance_km', $attributes);
        $totalKm = $hasTotalKm ? round((float) ($this->total_distance_km ?? 0), 1) : null;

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
            'on_time_rate' => $onTimeRate,
            'total_km' => $totalKm,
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
