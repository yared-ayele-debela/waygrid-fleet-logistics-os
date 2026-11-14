<?php

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\Depot;
use App\Models\Driver;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Driver>
 */
class DriverFactory extends Factory
{
    public function definition(): array
    {
        return [
            'public_id' => (string) Str::ulid(),
            'user_id' => User::factory()->withRole(UserRole::Driver),
            'depot_id' => Depot::factory(),
            'license_number' => strtoupper(fake()->unique()->bothify('CDL-##-######')),
            'license_class' => fake()->randomElement(['CDL-A', 'CDL-B', 'CE', 'C1E']),
            'license_expires_at' => now()->addMonths(fake()->numberBetween(3, 24))->toDateString(),
            'phone' => fake()->e164PhoneNumber(),
            'status' => fake()->randomElement(['available', 'on_duty', 'driving', 'off_duty']),
            'performance_score' => fake()->numberBetween(82, 99),
            'hours_this_week' => fake()->randomFloat(1, 12, 48),
        ];
    }

    public function expiredLicense(): static
    {
        return $this->state(fn () => [
            'license_expires_at' => now()->subDays(10)->toDateString(),
        ]);
    }
}
