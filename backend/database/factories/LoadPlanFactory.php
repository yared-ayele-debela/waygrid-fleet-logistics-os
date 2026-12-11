<?php

namespace Database\Factories;

use App\Enums\LoadPlanStatus;
use App\Models\LoadPlan;
use App\Models\Vehicle;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<LoadPlan>
 */
class LoadPlanFactory extends Factory
{
    public function definition(): array
    {
        return [
            'public_id' => (string) Str::ulid(),
            'code' => strtoupper(fake()->unique()->bothify('C#-##_#')),
            'vehicle_id' => Vehicle::factory(),
            'shipment_id' => null,
            'status' => LoadPlanStatus::Planning->value,
            'created_by' => null,
            'loaded_at' => null,
        ];
    }
}
