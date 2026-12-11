<?php

namespace App\Http\Requests\Shipment;

use App\Models\ShipmentStop;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateShipmentStopRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'sequence' => ['sometimes', 'integer', 'min:1', 'max:99'],
            'type' => ['sometimes', Rule::in(ShipmentStop::TYPES)],
            'name' => ['sometimes', 'string', 'max:160'],
            'address' => ['nullable', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'lat' => ['nullable', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'numeric', 'between:-180,180'],
            'status' => ['sometimes', Rule::in(ShipmentStop::STATUSES)],
            'planned_arrival_at' => ['nullable', 'date'],
            'planned_departure_at' => ['nullable', 'date'],
            'actual_arrival_at' => ['nullable', 'date'],
            'actual_departure_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
