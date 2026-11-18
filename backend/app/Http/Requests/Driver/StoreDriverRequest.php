<?php

namespace App\Http\Requests\Driver;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreDriverRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'name' => ['required_without:user_id', 'string', 'max:120'],
            'email' => ['required_without:user_id', 'email', 'unique:users,email'],
            'password' => ['nullable', 'string', 'min:8'],
            'depot_id' => ['nullable', 'integer', 'exists:depots,id'],
            'license_number' => ['required', 'string', 'max:64', 'unique:drivers,license_number'],
            'license_class' => ['required', 'string', 'max:24'],
            'license_expires_at' => ['required', 'date'],
            'phone' => ['required', 'string', 'max:40'],
            'status' => ['sometimes', Rule::in(['available', 'on_duty', 'driving', 'off_duty', 'on_leave'])],
            'performance_score' => ['sometimes', 'integer', 'min:0', 'max:100'],
            'hours_this_week' => ['sometimes', 'numeric', 'min:0', 'max:80'],
            'assigned_vehicle_id' => ['nullable', 'integer', 'exists:vehicles,id'],
        ];
    }
}
