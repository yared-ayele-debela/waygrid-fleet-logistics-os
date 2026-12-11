<?php

namespace App\Policies;

use App\Enums\PermissionName;
use App\Models\Geofence;
use App\Models\User;

class GeofencePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can(PermissionName::TrackingView->value);
    }

    public function view(User $user, Geofence $geofence): bool
    {
        return $user->can(PermissionName::TrackingView->value);
    }

    public function create(User $user): bool
    {
        return $user->can(PermissionName::GeofencesManage->value);
    }

    public function update(User $user, Geofence $geofence): bool
    {
        return $user->can(PermissionName::GeofencesManage->value);
    }

    public function delete(User $user, Geofence $geofence): bool
    {
        return $user->can(PermissionName::GeofencesManage->value);
    }
}
