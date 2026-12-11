<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class ShipmentNotificationSubscriptionResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'shipment_id' => $this->shipment_id,
            'channel' => $this->channel,
            'recipient' => $this->recipient,
            'recipient_name' => $this->recipient_name,
            'has_webhook_secret' => ! empty($this->webhook_secret),
            'events' => array_values($this->events ?? []),
            'enabled' => (bool) $this->enabled,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
