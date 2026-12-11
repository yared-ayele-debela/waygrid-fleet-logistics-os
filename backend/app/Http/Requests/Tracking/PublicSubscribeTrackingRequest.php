<?php

namespace App\Http\Requests\Tracking;

use App\Models\ShipmentNotificationSubscription;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class PublicSubscribeTrackingRequest extends FormRequest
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
            default => ['required', 'email:rfc', 'max:255'],
        };

        return [
            'channel' => ['required', Rule::in(['email', 'sms'])],
            'recipient' => $recipientRules,
            'recipient_name' => ['nullable', 'string', 'max:160'],
            'events' => ['required', 'array', 'min:1'],
            'events.*' => ['required', Rule::in(ShipmentNotificationSubscription::EVENTS)],
        ];
    }
}
