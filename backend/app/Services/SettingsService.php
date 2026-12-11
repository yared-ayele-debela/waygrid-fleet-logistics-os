<?php

namespace App\Services;

use App\Models\CompanySetting;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

class SettingsService
{
    public function getCompanySettings(): CompanySetting
    {
        return CompanySetting::firstOrCreate(
            ['id' => 1],
            [
                'company_name' => 'Haulora Logistics Group',
                'legal_entity' => 'Haulora International Freight B.V.',
                'tax_id' => 'NL862910442B01',
                'hq_address' => 'Maasvlakte Plaza 12, Rotterdam, NL',
                'timezone' => 'UTC',
                'currency' => 'USD',
                'distance_unit' => 'km',
                'weight_unit' => 'kg',
            ]
        );
    }

    public function updateCompanySettings(array $data): CompanySetting
    {
        $settings = $this->getCompanySettings();
        $settings->update($data);

        return $settings->fresh();
    }

    public function createUser(array $data): User
    {
        $user = User::create([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'password' => Hash::make($data['password']),
            'role' => $data['role'],
            'avatar' => $data['avatar'] ?? null,
            'locale' => $data['locale'] ?? 'en',
        ]);

        $user->syncRoles([$data['role']]);

        return $user->load('roles', 'permissions');
    }

    public function updateUser(User $user, array $data): User
    {
        if (isset($data['password'])) {
            $data['password'] = Hash::make($data['password']);
        }
        if (isset($data['email'])) {
            $data['email'] = strtolower($data['email']);
        }

        $user->update($data);

        if (isset($data['role'])) {
            $user->syncRoles([$data['role']]);
        }

        return $user->fresh()->load('roles', 'permissions');
    }

    public function updateUserRole(User $user, string $role, User $actor): User
    {
        $user->update(['role' => $role]);
        $user->syncRoles([$role]);

        activity('users')
            ->causedBy($actor)
            ->performedOn($user)
            ->withProperties(['role' => $role])
            ->log("Updated role for {$user->email} to {$role}");

        return $user->fresh()->load('roles', 'permissions');
    }
}
