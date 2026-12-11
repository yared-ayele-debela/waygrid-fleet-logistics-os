<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class MaintenanceScheduleResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        $vehicleKm = $this->whenLoaded('vehicle', fn () => $this->vehicle?->odometer_km);
        $remainingKm = is_int($vehicleKm) ? ($this->next_due_km - $vehicleKm) : null;
        $daysRemaining = $this->next_due_at
            ? (int) now()->startOfDay()->diffInDays($this->next_due_at->startOfDay(), false)
            : null;

        $severity = 'ok';
        if (($remainingKm !== null && $remainingKm <= 0) || ($daysRemaining !== null && $daysRemaining <= 0)) {
            $severity = 'overdue';
        } elseif (($remainingKm !== null && $remainingKm <= 3000) || ($daysRemaining !== null && $daysRemaining <= 14)) {
            $severity = 'due_soon';
        }

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'vehicle_id' => $this->vehicle_id,
            'vehicle_plate' => $this->whenLoaded('vehicle', fn () => $this->vehicle?->plate),
            'vehicle_odometer_km' => $vehicleKm,
            'type' => $this->type,
            'interval_km' => $this->interval_km,
            'interval_days' => $this->interval_days,
            'last_done_at' => $this->last_done_at?->toIso8601String(),
            'last_done_odometer_km' => $this->last_done_odometer_km,
            'next_due_at' => $this->next_due_at?->toIso8601String(),
            'next_due_km' => $this->next_due_km,
            'remaining_km' => $remainingKm,
            'days_remaining' => $daysRemaining,
            'severity' => $severity,
        ];
    }
}
