<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use App\Traits\QueryFilter;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Depot extends Model
{
    use HasFactory;
    use HasPublicUlid;
    use QueryFilter;
    use SoftDeletes;

    protected $fillable = [
        'public_id',
        'name',
        'code',
        'address',
        'city',
        'country',
        'region',
        'lat',
        'lng',
        'capacity_trucks',
    ];

    protected function casts(): array
    {
        return [
            'lat' => 'float',
            'lng' => 'float',
            'capacity_trucks' => 'integer',
        ];
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }

    public function drivers(): HasMany
    {
        return $this->hasMany(Driver::class);
    }
}
