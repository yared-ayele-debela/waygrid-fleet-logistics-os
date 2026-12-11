<?php

namespace App\Http\Requests\Fuel;

use Illuminate\Foundation\Http\FormRequest;

class UpdateFuelLogRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'liters' => ['sometimes', 'numeric', 'min:1', 'max:2000'],
            'cost' => ['sometimes', 'numeric', 'min:1'],
            'odometer_km' => ['sometimes', 'integer', 'min:0'],
            'distance_km' => ['sometimes', 'integer', 'min:0'],
            'station' => ['sometimes', 'string', 'max:160'],
            'filled_at' => ['sometimes', 'date'],
            'is_anomaly' => ['sometimes', 'boolean'],
            'anomaly_reason' => ['nullable', 'string', 'max:255'],
        ];
    }
}
