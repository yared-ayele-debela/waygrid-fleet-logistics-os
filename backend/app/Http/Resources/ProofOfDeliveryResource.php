<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class ProofOfDeliveryResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'shipment_id' => $this->shipment_id,
            'signed_by' => $this->signed_by,
            'signature_path' => $this->signature_path,
            'photo_path' => $this->photo_path,
            'notes' => $this->notes,
            'delivered_at' => $this->delivered_at?->toIso8601String(),
        ];
    }
}
