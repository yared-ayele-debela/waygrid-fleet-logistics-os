<?php

namespace App\Policies;

use App\Enums\PermissionName;
use App\Models\LoadPlan;
use App\Models\User;

class LoadPlanPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can(PermissionName::LoadPlansView->value);
    }

    public function view(User $user, LoadPlan $loadPlan): bool
    {
        return $user->can(PermissionName::LoadPlansView->value);
    }

    public function create(User $user): bool
    {
        return $user->can(PermissionName::LoadPlansManage->value);
    }

    public function update(User $user, LoadPlan $loadPlan): bool
    {
        return $user->can(PermissionName::LoadPlansManage->value);
    }

    public function delete(User $user, LoadPlan $loadPlan): bool
    {
        return $user->can(PermissionName::LoadPlansManage->value);
    }
}
