<?php

namespace App\Policies;

use App\Enums\PermissionName;
use App\Models\User;
use App\Models\Vehicle;

class VehiclePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can(PermissionName::VehiclesView->value);
    }

    public function view(User $user, Vehicle $vehicle): bool
    {
        return $user->can(PermissionName::VehiclesView->value);
    }

    public function create(User $user): bool
    {
        return $user->can(PermissionName::VehiclesManage->value);
    }

    public function update(User $user, Vehicle $vehicle): bool
    {
        return $user->can(PermissionName::VehiclesManage->value);
    }

    public function delete(User $user, Vehicle $vehicle): bool
    {
        return $user->can(PermissionName::VehiclesDelete->value);
    }
}
