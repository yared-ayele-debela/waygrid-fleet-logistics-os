<?php

namespace App\Policies;

use App\Enums\PermissionName;
use App\Models\FreightUnit;
use App\Models\User;

class FreightUnitPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can(PermissionName::ShipmentsView->value)
            || $user->can(PermissionName::LoadPlansView->value);
    }

    public function view(User $user, FreightUnit $freightUnit): bool
    {
        return $this->viewAny($user);
    }

    public function create(User $user): bool
    {
        return $user->can(PermissionName::ShipmentsManage->value);
    }

    public function update(User $user, FreightUnit $freightUnit): bool
    {
        return $user->can(PermissionName::ShipmentsManage->value)
            || $user->can(PermissionName::LoadPlansManage->value);
    }

    public function delete(User $user, FreightUnit $freightUnit): bool
    {
        return $user->can(PermissionName::ShipmentsManage->value);
    }
}
