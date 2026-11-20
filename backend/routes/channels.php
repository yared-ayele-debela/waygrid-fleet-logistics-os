<?php

use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('fleet.tracking', function ($user): bool {
    return $user !== null;
});

Broadcast::channel('vehicles.{vehicleId}', function ($user): bool {
    return $user !== null;
});

Broadcast::channel('shipments.{shipmentId}', function ($user): bool {
    return $user !== null;
});

Broadcast::channel('dispatch.board', function ($user): bool {
    return $user->hasAnyRole(['admin', 'dispatcher', 'fleet_manager']);
});

Broadcast::channel('alerts.feed', function ($user): bool {
    return $user !== null;
});
