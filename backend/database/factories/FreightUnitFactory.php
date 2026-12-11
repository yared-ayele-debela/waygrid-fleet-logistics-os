<?php

namespace Database\Factories;

use App\Models\FreightUnit;
use App\Models\Shipment;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<FreightUnit>
 */
class FreightUnitFactory extends Factory
{
    public function definition(): array
    {
        return [
            'public_id' => (string) Str::ulid(),
            'reference' => fake()->unique()->numerify('##########'),
            'shipment_id' => Shipment::factory(),
            'description' => fake()->randomElement([
                'Biotech Cold Pallets',
                'EV Powertrain Crates',
                'Industrial CNC Valves',
                'Solar Inverter Modules',
                'Retail Electronics Cartons',
                'Chilled Produce Containers',
            ]),
            'weight_kg' => fake()->numberBetween(600, 1950),
            'pallets' => fake()->numberBetween(1, 4),
            'route_code' => fake()->randomElement([
                'NYK-LDN',
                'CHI-DAL',
                'LAX-SEA',
                'MIA-ATL',
                'DEN-PHX',
                'SLO_MADRID',
                'SLO_BERLIN',
            ]),
            'status' => 'unassigned',
            'fragile' => fake()->boolean(25),
            'temperature_controlled' => fake()->boolean(20),
            'priority' => fake()->randomElement(['standard', 'express', 'critical']),
        ];
    }
}
