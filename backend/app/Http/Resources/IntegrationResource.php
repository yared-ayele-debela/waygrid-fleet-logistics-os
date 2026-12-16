<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class IntegrationResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        $masked = $this->maskedCredentials();

        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'provider' => $this->provider,
            'name' => $this->name,
            'category' => $this->category,
            'description' => $this->description,
            'enabled' => (bool) $this->enabled,
            'endpoint_url' => $this->endpoint_url,
            'has_api_key' => $masked['has_api_key'],
            'api_key_hint' => $masked['api_key_hint'],
            'has_webhook_secret' => $masked['has_webhook_secret'],
            'webhook_secret_hint' => $masked['webhook_secret_hint'],
            'settings' => $this->settings ?? (object) [],
            'last_synced_at' => $this->last_synced_at?->toIso8601String(),
            'last_sync_status' => $this->last_sync_status,
            'last_sync_message' => $this->last_sync_message,
            'last_sync_records' => (int) ($this->last_sync_records ?? 0),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
