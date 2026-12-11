<?php

namespace App\Policies;

use App\Enums\PermissionName;
use App\Models\Shipment;
use App\Models\User;

class ShipmentPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can(PermissionName::ShipmentsView->value);
    }

    public function view(User $user, Shipment $shipment): bool
    {
        return $user->can(PermissionName::ShipmentsView->value);
    }

    public function create(User $user): bool
    {
        return $user->can(PermissionName::ShipmentsManage->value);
    }

    public function update(User $user, Shipment $shipment): bool
    {
        return $user->can(PermissionName::ShipmentsManage->value);
    }

    public function delete(User $user, Shipment $shipment): bool
    {
        return $user->can(PermissionName::ShipmentsManage->value);
    }

    public function updateStatus(User $user, Shipment $shipment): bool
    {
        if ($user->can(PermissionName::ShipmentsManage->value)) {
            return true;
        }

        return $shipment->driver?->user_id === $user->id;
    }

    public function recordPod(User $user, Shipment $shipment): bool
    {
        if ($user->can(PermissionName::ShipmentsManage->value)) {
            return true;
        }

        return $shipment->driver?->user_id === $user->id;
    }
}
