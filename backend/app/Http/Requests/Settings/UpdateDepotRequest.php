<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDepotRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $depotId = $this->route('depot')?->id;

        return [
            'name' => ['sometimes', 'string', 'max:140'],
            'code' => ['nullable', 'string', 'max:20', Rule::unique('depots', 'code')->ignore($depotId)],
            'address' => ['sometimes', 'string', 'max:255'],
            'city' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'region' => ['sometimes', Rule::in(['EU', 'US'])],
            'lat' => ['sometimes', 'numeric', 'between:-90,90'],
            'lng' => ['sometimes', 'numeric', 'between:-180,180'],
            'capacity_trucks' => ['sometimes', 'integer', 'min:1', 'max:500'],
        ];
    }
}
