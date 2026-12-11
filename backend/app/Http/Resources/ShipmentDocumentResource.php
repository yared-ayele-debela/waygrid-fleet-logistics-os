<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ShipmentDocumentResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        $hasFile = ! empty($this->file_path) && Storage::disk('public')->exists($this->file_path);

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'shipment_id' => $this->shipment_id,
            'name' => $this->name,
            'type' => $this->type,
            'file_path' => $this->file_path,
            'has_file' => $hasFile,
            'file_url' => $hasFile ? url('storage/'.ltrim((string) $this->file_path, '/')) : null,
            'download_url' => $hasFile
                ? route('api.v1.shipments.documents.download', ['shipment' => $this->shipment_id, 'document' => $this->id])
                : null,
            'size_kb' => $this->size_kb,
            'uploaded_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
