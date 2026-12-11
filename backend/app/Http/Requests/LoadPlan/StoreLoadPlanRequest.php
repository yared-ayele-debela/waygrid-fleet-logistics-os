<?php

namespace App\Http\Requests\LoadPlan;

use Illuminate\Foundation\Http\FormRequest;

class StoreLoadPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'code' => ['nullable', 'string', 'max:40', 'unique:load_plans,code'],
            'vehicle_id' => ['required', 'integer', 'exists:vehicles,id'],
            'shipment_id' => ['nullable', 'integer', 'exists:shipments,id'],
        ];
    }
}
