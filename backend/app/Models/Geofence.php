<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use App\Traits\QueryFilter;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Geofence extends Model
{
    use HasFactory;
    use HasPublicUlid;
    use QueryFilter;
    use SoftDeletes;

    protected $fillable = [
        'public_id',
        'name',
        'type',
        'center_lat',
        'center_lng',
        'radius_m',
        'color',
    ];

    protected function casts(): array
    {
        return [
            'center_lat' => 'float',
            'center_lng' => 'float',
            'radius_m' => 'integer',
        ];
    }
}
