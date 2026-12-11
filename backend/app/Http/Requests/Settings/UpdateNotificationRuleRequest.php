<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateNotificationRuleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'event' => ['sometimes', 'string', 'max:80'],
            'channel' => ['sometimes', Rule::in(['email', 'sms', 'in_app', 'webhook'])],
            'enabled' => ['sometimes', 'boolean'],
        ];
    }
}
