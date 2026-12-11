<?php

namespace Database\Factories;

use App\Models\Geofence;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Geofence>
 */
class GeofenceFactory extends Factory
{
    public function definition(): array
    {
        return [
            'public_id' => (string) Str::ulid(),
            'name' => fake()->city().' Perimeter Zone',
            'type' => fake()->randomElement(['depot', 'warehouse', 'customer', 'restricted']),
            'center_lat' => fake()->latitude(30, 54),
            'center_lng' => fake()->longitude(-118, 16),
            'radius_m' => fake()->numberBetween(5000, 30000),
            'color' => fake()->randomElement(['#7C3AED', '#84CC16', '#0EA5E9']),
        ];
    }
}
