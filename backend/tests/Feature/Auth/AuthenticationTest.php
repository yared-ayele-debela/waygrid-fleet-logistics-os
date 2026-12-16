<?php

use App\Enums\PermissionName;
use App\Enums\UserRole;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

it('returns healthy status from v1 health endpoint', function (): void {
    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertJsonPath('data.service', 'Haulora API')
        ->assertJsonPath('data.status', 'ok');
});

it('authenticates a user and returns a sanctum bearer token with roles and permissions', function (): void {
    $user = User::factory()->withRole(UserRole::Admin)->create([
        'email' => 'admin@haulora.io',
        'password' => Hash::make('secret123'),
    ]);

    $response = $this->postJson('/api/v1/auth/login', [
        'email' => 'admin@haulora.io',
        'password' => 'secret123',
        'device_name' => 'pest-suite',
    ]);

    $response->assertOk()
        ->assertJsonStructure([
            'data' => [
                'token',
                'token_type',
                'user' => ['id', 'public_id', 'name', 'email', 'role', 'roles', 'permissions'],
            ],
            'meta',
            'links',
        ])
        ->assertJsonPath('data.token_type', 'Bearer')
        ->assertJsonPath('data.user.public_id', $user->public_id)
        ->assertJsonPath('data.user.role', 'admin');

    expect($response->json('data.user.permissions'))
        ->toContain(PermissionName::VehiclesDelete->value)
        ->toContain(PermissionName::SettingsManage->value);
});

it('rejects invalid credentials with 401 structured json error', function (): void {
    User::factory()->withRole(UserRole::Dispatcher)->create([
        'email' => 'dispatcher@haulora.io',
        'password' => Hash::make('correct-pass'),
    ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'dispatcher@haulora.io',
        'password' => 'wrong-pass',
    ])->assertUnauthorized()
        ->assertJsonPath('code', 'INVALID_CREDENTIALS')
        ->assertJsonPath('status', 401);
});

it('returns 422 structured validation errors on malformed login request', function (): void {
    $this->postJson('/api/v1/auth/login', [
        'email' => 'not-an-email',
        'password' => '123',
    ])->assertUnprocessable()
        ->assertJsonPath('code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['message', 'code', 'status', 'errors' => ['email', 'password']]);
});

it('fetches authenticated profile and revokes token on logout', function (): void {
    $user = User::factory()->withRole(UserRole::FleetManager)->create([
        'password' => Hash::make('fleetpass123'),
    ]);

    $token = $this->postJson('/api/v1/auth/login', [
        'email' => $user->email,
        'password' => 'fleetpass123',
    ])->json('data.token');

    $this->withToken($token)
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.email', $user->email)
        ->assertJsonPath('data.role', 'fleet_manager');

    $this->withToken($token)
        ->postJson('/api/v1/auth/logout')
        ->assertOk();

    expect($user->fresh()->tokens()->count())->toBe(0);
});

it('returns 401 when accessing protected endpoints without a token', function (): void {
    $this->getJson('/api/v1/auth/me')
        ->assertUnauthorized()
        ->assertJsonPath('code', 'UNAUTHENTICATED');
});

it('supports forgot password and password reset flows', function (): void {
    $user = User::factory()->withRole(UserRole::Driver)->create([
        'email' => 'driver@haulora.io',
    ]);

    $this->postJson('/api/v1/auth/forgot-password', [
        'email' => 'driver@haulora.io',
    ])->assertOk();

    $token = Password::createToken($user);

    $this->postJson('/api/v1/auth/reset-password', [
        'token' => $token,
        'email' => 'driver@haulora.io',
        'password' => 'NewSecurePass!2026',
        'password_confirmation' => 'NewSecurePass!2026',
    ])->assertOk();

    expect(Hash::check('NewSecurePass!2026', $user->fresh()->password))->toBeTrue();
});

it('assigns distinct permissions per role via spatie laravel-permission', function (): void {
    $driver = User::factory()->withRole(UserRole::Driver)->create();
    $dispatcher = User::factory()->withRole(UserRole::Dispatcher)->create();

    expect($driver->can(PermissionName::FuelManage->value))->toBeTrue()
        ->and($driver->can(PermissionName::DispatchManage->value))->toBeFalse()
        ->and($dispatcher->can(PermissionName::DispatchManage->value))->toBeTrue()
        ->and($dispatcher->can(PermissionName::SettingsManage->value))->toBeFalse();
});

it('allows drivers to load all dashboard telemetry, live tracking, and geofence endpoints', function (): void {
    $driver = User::factory()->withRole(UserRole::Driver)->create();
    Sanctum::actingAs($driver);

    $this->getJson('/api/v1/dashboard/kpis')->assertOk();
    $this->getJson('/api/v1/dashboard/shipments-by-status')->assertOk();
    $this->getJson('/api/v1/dashboard/weekly-shipments')->assertOk();
    $this->getJson('/api/v1/dashboard/activity')->assertOk();
    $this->getJson('/api/v1/dashboard/alerts')->assertOk();
    $this->getJson('/api/v1/tracking/vehicles')->assertOk();
    $this->getJson('/api/v1/geofences')->assertOk();
    $this->getJson('/api/v1/vehicles')->assertForbidden();
});
