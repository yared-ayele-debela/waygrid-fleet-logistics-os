<?php

namespace App\Http\Requests\Vehicle;

use App\Enums\VehicleStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateVehicleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $vehicleId = $this->route('vehicle')?->id;

        return [
            'plate' => ['sometimes', 'string', 'max:32', Rule::unique('vehicles', 'plate')->ignore($vehicleId)],
            'make' => ['sometimes', 'string', 'max:80'],
            'model' => ['sometimes', 'string', 'max:100'],
            'type' => ['sometimes', 'string', 'max:48'],
            'capacity_kg' => ['sometimes', 'numeric', 'min:500', 'max:60000'],
            'pallet_capacity' => ['sometimes', 'integer', 'min:1', 'max:66'],
            'bay_layout_id' => ['nullable', 'integer', 'exists:bay_layouts,id'],
            'status' => ['sometimes', Rule::in(VehicleStatus::values())],
            'depot_id' => ['nullable', 'integer', 'exists:depots,id'],
            'odometer_km' => ['sometimes', 'integer', 'min:0'],
            'current_driver_id' => ['nullable', 'integer', 'exists:drivers,id'],
            'vin' => ['sometimes', 'string', 'max:40', Rule::unique('vehicles', 'vin')->ignore($vehicleId)],
            'year' => ['sometimes', 'integer', 'min:1995', 'max:2030'],
            'fuel_type' => ['sometimes', Rule::in(['diesel', 'electric', 'lng', 'hybrid'])],
        ];
    }
}
