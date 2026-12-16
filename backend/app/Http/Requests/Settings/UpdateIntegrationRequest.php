<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;

class UpdateIntegrationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'enabled' => ['sometimes', 'boolean'],
            'endpoint_url' => ['nullable', 'url:http,https', 'max:500'],
            'api_key' => ['nullable', 'string', 'max:512'],
            'webhook_secret' => ['nullable', 'string', 'max:512'],
            'clear_api_key' => ['sometimes', 'boolean'],
            'clear_webhook_secret' => ['sometimes', 'boolean'],
            'settings' => ['nullable', 'array'],
            'settings.channel' => ['nullable', 'string', 'max:120'],
            'settings.organization_id' => ['nullable', 'string', 'max:120'],
            'settings.sync_interval_minutes' => ['nullable', 'integer', 'min:5', 'max:1440'],
        ];
    }
}
