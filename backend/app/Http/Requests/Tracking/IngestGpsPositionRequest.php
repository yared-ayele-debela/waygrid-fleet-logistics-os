<?php

namespace App\Http\Requests\Tracking;

use Illuminate\Foundation\Http\FormRequest;

class IngestGpsPositionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        if ($this->has('positions')) {
            return [
                'positions' => ['required', 'array', 'min:1', 'max:500'],
                'positions.*.vehicle_id' => ['required', 'integer', 'exists:vehicles,id'],
                'positions.*.lat' => ['required', 'numeric', 'between:-90,90'],
                'positions.*.lng' => ['required', 'numeric', 'between:-180,180'],
                'positions.*.speed' => ['required', 'numeric', 'min:0', 'max:220'],
                'positions.*.heading' => ['sometimes', 'numeric', 'min:0', 'max:360'],
                'positions.*.fuel_level_pct' => ['nullable', 'numeric', 'between:0,100'],
                'positions.*.engine_temp_c' => ['nullable', 'numeric', 'between:-40,200'],
                'positions.*.battery_volts' => ['nullable', 'numeric', 'between:0,1000'],
                'positions.*.tire_pressure_psi' => ['nullable', 'numeric', 'between:0,200'],
                'positions.*.recorded_at' => ['nullable', 'date'],
            ];
        }

        return [
            'vehicle_id' => ['required', 'integer', 'exists:vehicles,id'],
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
            'speed' => ['required', 'numeric', 'min:0', 'max:220'],
            'heading' => ['sometimes', 'numeric', 'min:0', 'max:360'],
            'fuel_level_pct' => ['nullable', 'numeric', 'between:0,100'],
            'engine_temp_c' => ['nullable', 'numeric', 'between:-40,200'],
            'battery_volts' => ['nullable', 'numeric', 'between:0,1000'],
            'tire_pressure_psi' => ['nullable', 'numeric', 'between:0,200'],
            'recorded_at' => ['nullable', 'date'],
        ];
    }
}
