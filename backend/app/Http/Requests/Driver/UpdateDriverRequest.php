<?php

namespace App\Http\Requests\Driver;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDriverRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $driverId = $this->route('driver')?->id;

        return [
            'name' => ['sometimes', 'string', 'max:120'],
            'depot_id' => ['nullable', 'integer', 'exists:depots,id'],
            'license_number' => ['sometimes', 'string', 'max:64', Rule::unique('drivers', 'license_number')->ignore($driverId)],
            'license_class' => ['sometimes', 'string', 'max:24'],
            'license_expires_at' => ['sometimes', 'date'],
            'phone' => ['sometimes', 'string', 'max:40'],
            'status' => ['sometimes', Rule::in(['available', 'on_duty', 'driving', 'off_duty', 'on_leave'])],
            'performance_score' => ['sometimes', 'integer', 'min:0', 'max:100'],
            'hours_this_week' => ['sometimes', 'numeric', 'min:0', 'max:80'],
            'assigned_vehicle_id' => ['nullable', 'integer', 'exists:vehicles,id'],
        ];
    }
}
