<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class ShipmentNotificationLogResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'shipment_id' => $this->shipment_id,
            'subscription_id' => $this->subscription_id,
            'event' => $this->event,
            'channel' => $this->channel,
            'recipient' => $this->recipient,
            'status' => $this->status,
            'response_code' => $this->response_code,
            'response_body' => $this->response_body,
            'sent_at' => $this->sent_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
