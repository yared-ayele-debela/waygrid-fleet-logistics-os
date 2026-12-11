<?php

namespace App\Http\Requests\Maintenance;

use Illuminate\Foundation\Http\FormRequest;

class StoreMaintenanceScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'vehicle_id' => ['required', 'integer', 'exists:vehicles,id'],
            'type' => ['required', 'string', 'max:80'],
            'interval_km' => ['required', 'integer', 'min:1000'],
            'interval_days' => ['required', 'integer', 'min:7'],
            'last_done_at' => ['nullable', 'date'],
            'last_done_odometer_km' => ['sometimes', 'integer', 'min:0'],
            'next_due_at' => ['nullable', 'date'],
            'next_due_km' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
