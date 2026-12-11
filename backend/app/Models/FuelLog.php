<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use App\Traits\QueryFilter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FuelLog extends Model
{
    use HasFactory;
    use HasPublicUlid;
    use QueryFilter;

    protected $fillable = [
        'public_id',
        'vehicle_id',
        'driver_id',
        'liters',
        'cost',
        'odometer_km',
        'distance_km',
        'station',
        'filled_at',
        'is_anomaly',
        'anomaly_reason',
    ];

    protected function casts(): array
    {
        return [
            'liters' => 'float',
            'cost' => 'float',
            'odometer_km' => 'integer',
            'distance_km' => 'integer',
            'filled_at' => 'datetime',
            'is_anomaly' => 'boolean',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function scopeAnomalies(Builder $query): Builder
    {
        return $query->where('is_anomaly', true);
    }
}
