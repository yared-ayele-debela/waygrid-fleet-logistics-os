<?php

namespace App\Http\Requests\Fuel;

use Illuminate\Foundation\Http\FormRequest;

class StoreFuelLogRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'vehicle_id' => ['required', 'integer', 'exists:vehicles,id'],
            'driver_id' => ['nullable', 'integer', 'exists:drivers,id'],
            'liters' => ['required', 'numeric', 'min:1', 'max:2000'],
            'cost' => ['required', 'numeric', 'min:1'],
            'odometer_km' => ['required', 'integer', 'min:0'],
            'distance_km' => ['sometimes', 'integer', 'min:0'],
            'station' => ['required', 'string', 'max:160'],
            'filled_at' => ['required', 'date'],
        ];
    }
}
