<?php

namespace App\Policies;

use App\Enums\PermissionName;
use App\Models\MaintenanceSchedule;
use App\Models\User;

class MaintenanceSchedulePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can(PermissionName::MaintenanceView->value);
    }

    public function view(User $user, MaintenanceSchedule $schedule): bool
    {
        return $user->can(PermissionName::MaintenanceView->value);
    }

    public function create(User $user): bool
    {
        return $user->can(PermissionName::MaintenanceManage->value);
    }

    public function update(User $user, MaintenanceSchedule $schedule): bool
    {
        return $user->can(PermissionName::MaintenanceManage->value);
    }

    public function delete(User $user, MaintenanceSchedule $schedule): bool
    {
        return $user->can(PermissionName::MaintenanceManage->value);
    }
}
