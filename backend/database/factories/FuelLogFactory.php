<?php

namespace Database\Factories;

use App\Models\FuelLog;
use App\Models\Vehicle;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<FuelLog>
 */
class FuelLogFactory extends Factory
{
    public function definition(): array
    {
        $liters = fake()->randomFloat(2, 160, 420);

        return [
            'public_id' => (string) Str::ulid(),
            'vehicle_id' => Vehicle::factory(),
            'driver_id' => null,
            'liters' => $liters,
            'cost' => round($liters * fake()->randomFloat(2, 1.08, 1.82), 2),
            'odometer_km' => fake()->numberBetween(45000, 310000),
            'distance_km' => fake()->numberBetween(650, 1300),
            'station' => fake()->randomElement([
                'Shell EuroTruck A2',
                'Aral Autohof Elbe',
                'Love’s Travel Stop #412',
                'Pilot Flying J #708',
                'TA Petro Center Macon',
            ]),
            'filled_at' => now()->subDays(fake()->numberBetween(0, 30)),
            'is_anomaly' => false,
            'anomaly_reason' => null,
        ];
    }
}
