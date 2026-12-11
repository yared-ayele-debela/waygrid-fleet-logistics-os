<?php

namespace App\Http\Requests\Shipment;

use App\Models\ShipmentNotificationSubscription;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreShipmentNotificationSubscriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $channel = (string) $this->input('channel', 'email');

        $recipientRules = match ($channel) {
            'sms' => ['required', 'string', 'max:32', 'regex:/^\+?[0-9\s\-\(\)]{7,24}$/'],
            'webhook' => ['required', 'url:http,https', 'max:255'],
            default => ['required', 'email:rfc', 'max:255'],
        };

        return [
            'channel' => ['required', Rule::in(ShipmentNotificationSubscription::CHANNELS)],
            'recipient' => $recipientRules,
            'recipient_name' => ['nullable', 'string', 'max:160'],
            'webhook_secret' => ['nullable', 'string', 'max:255'],
            'events' => ['required', 'array', 'min:1'],
            'events.*' => ['required', Rule::in(ShipmentNotificationSubscription::EVENTS)],
            'enabled' => ['sometimes', 'boolean'],
        ];
    }
}
