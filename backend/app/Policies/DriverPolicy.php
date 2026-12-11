<?php

namespace App\Policies;

use App\Enums\PermissionName;
use App\Models\Driver;
use App\Models\User;

class DriverPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can(PermissionName::DriversView->value);
    }

    public function view(User $user, Driver $driver): bool
    {
        return $user->can(PermissionName::DriversView->value) || $driver->user_id === $user->id;
    }

    public function create(User $user): bool
    {
        return $user->can(PermissionName::DriversManage->value);
    }

    public function update(User $user, Driver $driver): bool
    {
        return $user->can(PermissionName::DriversManage->value);
    }

    public function delete(User $user, Driver $driver): bool
    {
        return $user->can(PermissionName::DriversManage->value);
    }
}
