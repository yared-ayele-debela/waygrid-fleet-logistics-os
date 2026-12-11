<?php

namespace App\Http\Requests\Shipment;

use Illuminate\Foundation\Http\FormRequest;

class UpdateShipmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'origin_id' => ['sometimes', 'integer', 'exists:locations,id'],
            'destination_id' => ['sometimes', 'integer', 'exists:locations,id'],
            'customer_name' => ['nullable', 'string', 'max:160'],
            'vehicle_id' => ['nullable', 'integer', 'exists:vehicles,id'],
            'driver_id' => ['nullable', 'integer', 'exists:drivers,id'],
            'scheduled_start' => ['sometimes', 'date'],
            'scheduled_end' => ['sometimes', 'date'],
            'distance_km' => ['sometimes', 'numeric', 'min:0'],
            'revenue' => ['sometimes', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
