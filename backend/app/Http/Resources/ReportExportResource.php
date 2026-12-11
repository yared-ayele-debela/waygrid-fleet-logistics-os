<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class ReportExportResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'export_id' => $this->public_id,
            'user_id' => $this->user_id,
            'type' => $this->type,
            'format' => $this->format,
            'region' => $this->region,
            'from' => $this->from_date?->toDateString(),
            'to' => $this->to_date?->toDateString(),
            'status' => $this->status,
            'file_path' => $this->file_path,
            'file_name' => basename((string) $this->file_path),
            'download_url' => $this->status === 'completed'
                ? route('api.v1.reports.exports.download', ['export' => $this->public_id])
                : null,
            'error_message' => $this->error_message,
            'completed_at' => $this->completed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
