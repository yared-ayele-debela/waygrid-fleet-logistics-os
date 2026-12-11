<?php

namespace App\Http\Requests\FreightUnit;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreFreightUnitRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'reference' => ['nullable', 'string', 'max:40', 'unique:freight_units,reference'],
            'description' => ['required', 'string', 'max:200'],
            'weight_kg' => ['required', 'numeric', 'min:1', 'max:30000'],
            'pallets' => ['sometimes', 'integer', 'min:1', 'max:66'],
            'route_code' => ['required', 'string', 'max:32'],
            'status' => ['sometimes', Rule::in(['unassigned', 'planned', 'loaded', 'in_transit', 'delivered'])],
            'fragile' => ['sometimes', 'boolean'],
            'temperature_controlled' => ['sometimes', 'boolean'],
            'priority' => ['sometimes', Rule::in(['standard', 'express', 'critical'])],
        ];
    }
}
