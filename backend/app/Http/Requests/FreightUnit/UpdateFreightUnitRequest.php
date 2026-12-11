<?php

namespace App\Http\Requests\FreightUnit;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateFreightUnitRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $unitId = $this->route('freight_unit')?->id;

        return [
            'reference' => ['sometimes', 'string', 'max:40', Rule::unique('freight_units', 'reference')->ignore($unitId)],
            'description' => ['sometimes', 'string', 'max:200'],
            'weight_kg' => ['sometimes', 'numeric', 'min:1', 'max:30000'],
            'pallets' => ['sometimes', 'integer', 'min:1', 'max:66'],
            'route_code' => ['sometimes', 'string', 'max:32'],
            'status' => ['sometimes', Rule::in(['unassigned', 'planned', 'loaded', 'in_transit', 'delivered'])],
            'fragile' => ['sometimes', 'boolean'],
            'temperature_controlled' => ['sometimes', 'boolean'],
            'priority' => ['sometimes', Rule::in(['standard', 'express', 'critical'])],
        ];
    }
}
