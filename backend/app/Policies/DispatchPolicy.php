<?php

namespace App\Policies;

use App\Enums\PermissionName;
use App\Models\DispatchAssignment;
use App\Models\User;

class DispatchPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can(PermissionName::DispatchView->value);
    }

    public function manage(User $user, ?DispatchAssignment $assignment = null): bool
    {
        return $user->can(PermissionName::DispatchManage->value);
    }
}
