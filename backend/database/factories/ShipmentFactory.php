<?php

namespace Database\Factories;

use App\Enums\ShipmentStatus;
use App\Models\Location;
use App\Models\Shipment;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Shipment>
 */
class ShipmentFactory extends Factory
{
    public function definition(): array
    {
        $start = now()->addHours(fake()->numberBetween(-72, 72));

        return [
            'public_id' => (string) Str::ulid(),
            'reference' => fake()->randomElement(['USA', 'EUR']).'-'.fake()->unique()->numerify('########'),
            'origin_id' => Location::factory(),
            'destination_id' => Location::factory(),
            'customer_name' => fake()->company(),
            'status' => ShipmentStatus::Scheduled->value,
            'progress_percent' => 0,
            'vehicle_id' => null,
            'driver_id' => null,
            'scheduled_start' => $start,
            'scheduled_end' => (clone $start)->addHours(fake()->numberBetween(6, 24)),
            'actual_start' => null,
            'actual_end' => null,
            'dispatcher_id' => null,
            'distance_km' => fake()->numberBetween(320, 2100),
            'revenue' => fake()->randomFloat(2, 1200, 8900),
            'notes' => 'Standard corridor handling instructions.',
        ];
    }
}
