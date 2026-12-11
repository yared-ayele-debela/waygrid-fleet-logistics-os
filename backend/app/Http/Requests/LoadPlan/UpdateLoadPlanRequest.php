<?php

namespace App\Http\Requests\LoadPlan;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateLoadPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $planId = $this->route('load_plan')?->id;

        return [
            'code' => ['sometimes', 'string', 'max:40', Rule::unique('load_plans', 'code')->ignore($planId)],
            'shipment_id' => ['nullable', 'integer', 'exists:shipments,id'],
        ];
    }
}
