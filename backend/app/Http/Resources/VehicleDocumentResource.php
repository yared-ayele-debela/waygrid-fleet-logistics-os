<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class VehicleDocumentResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        $daysUntilExpiry = $this->expires_at ? (int) now()->startOfDay()->diffInDays($this->expires_at->startOfDay(), false) : null;

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'vehicle_id' => $this->vehicle_id,
            'type' => $this->type,
            'name' => $this->name ?? $this->type,
            'file_path' => $this->file_path,
            'expires_at' => $this->expires_at?->toDateString(),
            'days_until_expiry' => $daysUntilExpiry,
            'expiry_state' => $daysUntilExpiry === null
                ? 'unknown'
                : ($daysUntilExpiry < 0 ? 'expired' : ($daysUntilExpiry <= 30 ? 'expiring_soon' : 'valid')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
