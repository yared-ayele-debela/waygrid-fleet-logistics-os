<?php

namespace App\Http\Requests\Vehicle;

use App\Enums\VehicleStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreVehicleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'plate' => ['required', 'string', 'max:32', 'unique:vehicles,plate'],
            'make' => ['required', 'string', 'max:80'],
            'model' => ['required', 'string', 'max:100'],
            'type' => ['required', 'string', 'max:48'],
            'capacity_kg' => ['required', 'numeric', 'min:500', 'max:60000'],
            'pallet_capacity' => ['sometimes', 'integer', 'min:1', 'max:66'],
            'bay_layout_id' => ['nullable', 'integer', 'exists:bay_layouts,id'],
            'status' => ['sometimes', Rule::in(VehicleStatus::values())],
            'depot_id' => ['nullable', 'integer', 'exists:depots,id'],
            'odometer_km' => ['sometimes', 'integer', 'min:0'],
            'current_driver_id' => ['nullable', 'integer', 'exists:drivers,id'],
            'vin' => ['required', 'string', 'max:40', 'unique:vehicles,vin'],
            'year' => ['required', 'integer', 'min:1995', 'max:2030'],
            'fuel_type' => ['sometimes', Rule::in(['diesel', 'electric', 'lng', 'hybrid'])],
        ];
    }
}
