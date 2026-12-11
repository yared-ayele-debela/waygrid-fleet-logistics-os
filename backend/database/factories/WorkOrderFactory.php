<?php

namespace Database\Factories;

use App\Enums\WorkOrderStatus;
use App\Models\Vehicle;
use App\Models\WorkOrder;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<WorkOrder>
 */
class WorkOrderFactory extends Factory
{
    public function definition(): array
    {
        return [
            'public_id' => (string) Str::ulid(),
            'code' => 'WO-2026-'.fake()->unique()->numerify('####'),
            'vehicle_id' => Vehicle::factory(),
            'title' => fake()->randomElement([
                'Preventive B-Service Inspection',
                'Air Brake Pad & Compressor Replacement',
                'DPF Filter Regeneration',
                'Drive Axle Tire Replacement',
                'ThermoKing Reefer Calibration',
            ]),
            'category' => fake()->randomElement(['Preventive', 'Brakes', 'Engine', 'Tires', 'Electrical', 'Refrigeration']),
            'priority' => fake()->randomElement(['low', 'medium', 'high', 'critical']),
            'status' => WorkOrderStatus::Open->value,
            'cost' => fake()->randomFloat(2, 350, 3400),
            'vendor' => fake()->company().' Fleet Care',
            'mechanic' => fake()->name(),
            'notes' => 'Scheduled preventive maintenance task.',
            'opened_at' => now()->subDays(fake()->numberBetween(0, 12)),
            'scheduled_at' => now()->addDays(fake()->numberBetween(1, 14)),
            'closed_at' => null,
        ];
    }
}
