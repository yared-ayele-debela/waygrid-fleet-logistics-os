<?php

namespace Database\Factories;

use App\Models\Depot;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Depot>
 */
class DepotFactory extends Factory
{
    public function definition(): array
    {
        return [
            'public_id' => (string) Str::ulid(),
            'name' => fake()->city().' Logistics Hub',
            'code' => strtoupper(fake()->unique()->lexify('???')).'-'.fake()->numberBetween(10, 99),
            'address' => fake()->streetAddress(),
            'city' => fake()->city(),
            'country' => fake()->country(),
            'region' => fake()->randomElement(['EU', 'US']),
            'lat' => fake()->latitude(30, 54),
            'lng' => fake()->longitude(-118, 16),
            'capacity_trucks' => fake()->numberBetween(12, 32),
        ];
    }
}
