<?php

namespace App\Http\Requests\Shipment;

use App\Models\ShipmentNotificationSubscription;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateShipmentNotificationSubscriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'recipient_name' => ['nullable', 'string', 'max:160'],
            'webhook_secret' => ['nullable', 'string', 'max:255'],
            'events' => ['sometimes', 'array', 'min:1'],
            'events.*' => ['required', Rule::in(ShipmentNotificationSubscription::EVENTS)],
            'enabled' => ['sometimes', 'boolean'],
        ];
    }
}
