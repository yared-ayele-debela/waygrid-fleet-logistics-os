<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCompanySettingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'company_name' => ['sometimes', 'string', 'max:160'],
            'legal_entity' => ['sometimes', 'string', 'max:200'],
            'tax_id' => ['sometimes', 'string', 'max:64'],
            'hq_address' => ['sometimes', 'string', 'max:255'],
            'timezone' => ['sometimes', 'string', 'max:64'],
            'currency' => ['sometimes', Rule::in(['USD', 'EUR', 'GBP'])],
            'distance_unit' => ['sometimes', Rule::in(['km', 'mi'])],
            'weight_unit' => ['sometimes', Rule::in(['kg', 'lb'])],
            'integrations' => ['sometimes', 'array'],
        ];
    }
}
