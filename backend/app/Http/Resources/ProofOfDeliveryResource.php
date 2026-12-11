<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ProofOfDeliveryResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        $hasSignature = ! empty($this->signature_path) && Storage::disk('public')->exists($this->signature_path);
        $hasPhoto = ! empty($this->photo_path) && Storage::disk('public')->exists($this->photo_path);

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'shipment_id' => $this->shipment_id,
            'signed_by' => $this->signed_by,
            'signature_path' => $this->signature_path,
            'signature_url' => $hasSignature ? url('storage/'.ltrim((string) $this->signature_path, '/')) : null,
            'photo_path' => $this->photo_path,
            'photo_url' => $hasPhoto ? url('storage/'.ltrim((string) $this->photo_path, '/')) : null,
            'notes' => $this->notes,
            'delivered_at' => $this->delivered_at?->toIso8601String(),
        ];
    }
}
