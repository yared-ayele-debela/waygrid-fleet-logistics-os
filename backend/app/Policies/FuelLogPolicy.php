<?php

namespace App\Policies;

use App\Enums\PermissionName;
use App\Models\FuelLog;
use App\Models\User;

class FuelLogPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can(PermissionName::FuelView->value);
    }

    public function view(User $user, FuelLog $fuelLog): bool
    {
        return $user->can(PermissionName::FuelView->value);
    }

    public function create(User $user): bool
    {
        return $user->can(PermissionName::FuelManage->value);
    }

    public function update(User $user, FuelLog $fuelLog): bool
    {
        return $user->can(PermissionName::FuelManage->value);
    }

    public function delete(User $user, FuelLog $fuelLog): bool
    {
        return $user->can(PermissionName::FuelManage->value);
    }
}
