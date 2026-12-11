<?php

namespace App\Http\Requests\LoadPlan;

use Illuminate\Foundation\Http\FormRequest;

class AssignBayRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'freight_unit_id' => ['required', 'integer', 'exists:freight_units,id'],
            'bay_id' => ['required', 'integer', 'exists:bays,id'],
            'sequence' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
