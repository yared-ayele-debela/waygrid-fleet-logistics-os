<?php

namespace Database\Factories;

use App\Models\Location;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Location>
 */
class LocationFactory extends Factory
{
    public function definition(): array
    {
        return [
            'public_id' => (string) Str::ulid(),
            'name' => fake()->company().' Terminal',
            'address' => fake()->streetAddress(),
            'city' => fake()->city(),
            'country' => fake()->countryCode(),
            'region' => fake()->randomElement(['EU', 'US']),
            'lat' => fake()->latitude(30, 54),
            'lng' => fake()->longitude(-118, 16),
            'type' => fake()->randomElement(['customer', 'warehouse', 'port', 'depot']),
        ];
    }
}
