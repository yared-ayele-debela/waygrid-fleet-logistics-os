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
                'positions.*.recorded_at' => ['nullable', 'date'],
            ];
        }

        return [
            'vehicle_id' => ['required', 'integer', 'exists:vehicles,id'],
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
            'speed' => ['required', 'numeric', 'min:0', 'max:220'],
            'heading' => ['sometimes', 'numeric', 'min:0', 'max:360'],
            'recorded_at' => ['nullable', 'date'],
        ];
    }
}
