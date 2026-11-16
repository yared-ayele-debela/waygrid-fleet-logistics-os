<?php

namespace App\Enums;

enum ShipmentStatus: string
{
    case Queued = 'queued';
    case Scheduled = 'scheduled';
    case Loading = 'loading';
    case InTransit = 'in_transit';
    case Delivered = 'delivered';
    case Delayed = 'delayed';
    case Cancelled = 'cancelled';

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
