<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class ShipmentDocumentResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'shipment_id' => $this->shipment_id,
            'name' => $this->name,
            'type' => $this->type,
            'file_path' => $this->file_path,
            'size_kb' => $this->size_kb,
            'uploaded_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
