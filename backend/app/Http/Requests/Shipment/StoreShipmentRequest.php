<?php

namespace App\Http\Requests\Shipment;

use App\Enums\ShipmentStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreShipmentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'reference' => ['nullable', 'string', 'max:40', 'unique:shipments,reference'],
            'origin_id' => ['required_without:origin_city', 'nullable', 'integer', 'exists:locations,id'],
            'destination_id' => [
                'required_without:destination_city',
                'nullable',
                'integer',
                'exists:locations,id',
                Rule::when($this->filled('origin_id'), ['different:origin_id']),
            ],
            'origin_city' => ['required_without:origin_id', 'nullable', 'string', 'max:120'],
            'origin_country' => ['nullable', 'string', 'max:80'],
            'origin_address' => ['nullable', 'string', 'max:255'],
            'destination_city' => ['required_without:destination_id', 'nullable', 'string', 'max:120'],
            'destination_country' => ['nullable', 'string', 'max:80'],
            'destination_address' => ['nullable', 'string', 'max:255'],
            'region' => ['sometimes', Rule::in(['EU', 'US'])],
            'customer_name' => ['nullable', 'string', 'max:160'],
            'status' => ['sometimes', Rule::in(ShipmentStatus::values())],
            'vehicle_id' => ['nullable', 'integer', 'exists:vehicles,id'],
            'driver_id' => ['nullable', 'integer', 'exists:drivers,id'],
            'scheduled_start' => ['required', 'date'],
            'scheduled_end' => ['required', 'date', 'after:scheduled_start'],
            'distance_km' => ['sometimes', 'numeric', 'min:0'],
            'revenue' => ['sometimes', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'freight_units' => ['sometimes', 'array'],
            'freight_units.*.reference' => ['nullable', 'string', 'max:40', 'distinct'],
            'freight_units.*.description' => ['required_with:freight_units', 'string', 'max:200'],
            'freight_units.*.weight_kg' => ['required_with:freight_units', 'numeric', 'min:1'],
            'freight_units.*.pallets' => ['sometimes', 'integer', 'min:1', 'max:66'],
            'freight_units.*.route_code' => ['required_with:freight_units', 'string', 'max:32'],
            'freight_units.*.fragile' => ['sometimes', 'boolean'],
            'freight_units.*.temperature_controlled' => ['sometimes', 'boolean'],
            'freight_units.*.priority' => ['sometimes', Rule::in(['standard', 'express', 'critical'])],
        ];
    }
}
