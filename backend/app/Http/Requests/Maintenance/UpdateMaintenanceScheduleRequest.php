<?php

namespace App\Http\Requests\Maintenance;

use Illuminate\Foundation\Http\FormRequest;

class UpdateMaintenanceScheduleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'type' => ['sometimes', 'string', 'max:80'],
            'interval_km' => ['sometimes', 'integer', 'min:1000'],
            'interval_days' => ['sometimes', 'integer', 'min:7'],
            'last_done_at' => ['nullable', 'date'],
            'last_done_odometer_km' => ['sometimes', 'integer', 'min:0'],
            'next_due_at' => ['nullable', 'date'],
            'next_due_km' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
