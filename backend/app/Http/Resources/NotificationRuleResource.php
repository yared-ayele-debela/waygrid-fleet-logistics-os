<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

class NotificationRuleResource extends BaseResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'public_id' => $this->public_id,
            'user_id' => $this->user_id,
            'event' => $this->event,
            'channel' => $this->channel,
            'enabled' => $this->enabled,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
