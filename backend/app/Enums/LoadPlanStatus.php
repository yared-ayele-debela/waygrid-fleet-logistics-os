<?php

namespace App\Enums;

enum LoadPlanStatus: string
{
    case Planning = 'planning';
    case Loaded = 'loaded';

    /** @return array<int, string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
