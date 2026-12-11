<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreNotificationRuleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'event' => ['required', 'string', 'max:80'],
            'channel' => ['required', Rule::in(['email', 'sms', 'in_app', 'webhook'])],
            'enabled' => ['sometimes', 'boolean'],
        ];
    }
}
