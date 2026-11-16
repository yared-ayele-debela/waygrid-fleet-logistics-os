<?php

namespace App\Enums;

enum DispatchStatus: string
{
    case Unassigned = 'unassigned';
    case Assigned = 'assigned';
    case EnRoute = 'en_route';
    case Completed = 'completed';

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
