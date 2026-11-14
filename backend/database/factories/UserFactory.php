<?php

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected static ?string $password = null;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'public_id' => (string) Str::ulid(),
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'role' => UserRole::Dispatcher->value,
            'avatar' => null,
            'locale' => fake()->randomElement(['en', 'de', 'nl', 'fr']),
            'remember_token' => Str::random(10),
        ];
    }

    public function withRole(UserRole $role): static
    {
        return $this->state(fn () => ['role' => $role->value])
            ->afterCreating(function (User $user) use ($role): void {
                if (Role::where('name', $role->value)->exists()) {
                    $user->syncRoles([$role->value]);
                }
            });
    }
}
