<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class ShipmentTrackingLinkResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'shipment_id' => $this->shipment_id,
            'token' => $this->token,
            'share_url' => $this->shareUrl(),
            'is_active' => (bool) $this->is_active,
            'is_accessible' => $this->isAccessible(),
            'allow_documents' => (bool) $this->allow_documents,
            'expires_at' => $this->expires_at?->toIso8601String(),
            'revoked_at' => $this->revoked_at?->toIso8601String(),
            'view_count' => (int) $this->view_count,
            'last_viewed_at' => $this->last_viewed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
