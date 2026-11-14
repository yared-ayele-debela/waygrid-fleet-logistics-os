<?php

namespace Database\Factories;

use App\Enums\VehicleStatus;
use App\Models\BayLayout;
use App\Models\Depot;
use App\Models\Vehicle;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Vehicle>
 */
class VehicleFactory extends Factory
{
    public function definition(): array
    {
        return [
            'public_id' => (string) Str::ulid(),
            'plate' => strtoupper(fake()->unique()->bothify('??-###-??')),
            'make' => fake()->randomElement(['Volvo', 'Scania', 'Mercedes-Benz', 'Freightliner', 'Kenworth', 'Peterbilt', 'DAF']),
            'model' => fake()->randomElement(['FH16 Aero', 'R500 Super', 'Actros L', 'Cascadia 126', 'T680 Next Gen', '579 UltraLoft', 'XG+ 530']),
            'type' => fake()->randomElement(['Semi-Truck', 'Refrigerated', 'Box Truck', 'Flatbed', 'Tanker']),
            'capacity_kg' => fake()->randomElement([14000, 22000, 24000, 26000]),
            'pallet_capacity' => fake()->randomElement([18, 26, 33]),
            'bay_layout_id' => BayLayout::factory()->withBays(),
            'status' => VehicleStatus::Available->value,
            'depot_id' => Depot::factory(),
            'odometer_km' => fake()->numberBetween(25000, 320000),
            'current_driver_id' => null,
            'vin' => strtoupper(fake()->unique()->bothify('HL2025????????###')),
            'year' => fake()->numberBetween(2021, 2026),
            'fuel_type' => fake()->randomElement(['diesel', 'electric', 'lng', 'hybrid']),
        ];
    }
}
