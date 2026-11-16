<?php

namespace App\Enums;

enum VehicleStatus: string
{
    case Available = 'available';
    case InTransit = 'in_transit';
    case Loading = 'loading';
    case Maintenance = 'maintenance';
    case Offline = 'offline';

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
