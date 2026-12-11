<?php

namespace App\Policies;

use App\Enums\PermissionName;
use App\Models\User;
use App\Models\WorkOrder;

class WorkOrderPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can(PermissionName::MaintenanceView->value);
    }

    public function view(User $user, WorkOrder $workOrder): bool
    {
        return $user->can(PermissionName::MaintenanceView->value);
    }

    public function create(User $user): bool
    {
        return $user->can(PermissionName::MaintenanceManage->value);
    }

    public function update(User $user, WorkOrder $workOrder): bool
    {
        return $user->can(PermissionName::MaintenanceManage->value);
    }

    public function delete(User $user, WorkOrder $workOrder): bool
    {
        return $user->can(PermissionName::MaintenanceManage->value);
    }
}
