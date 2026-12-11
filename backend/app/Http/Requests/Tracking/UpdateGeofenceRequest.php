<?php

namespace App\Http\Requests\Tracking;

use Illuminate\Foundation\Http\FormRequest;

class UpdateGeofenceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:120'],
            'type' => ['sometimes', 'string', 'max:32'],
            'center_lat' => ['sometimes', 'numeric', 'between:-90,90'],
            'center_lng' => ['sometimes', 'numeric', 'between:-180,180'],
            'radius_m' => ['sometimes', 'integer', 'min:100', 'max:250000'],
            'color' => ['sometimes', 'string', 'max:16'],
        ];
    }
}
