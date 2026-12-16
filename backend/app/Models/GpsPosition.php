<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GpsPosition extends Model
{
    use HasFactory;

    protected $fillable = [
        'vehicle_id',
        'lat',
        'lng',
        'speed',
        'heading',
        'fuel_level_pct',
        'engine_temp_c',
        'battery_volts',
        'tire_pressure_psi',
        'recorded_at',
    ];

    protected function casts(): array
    {
        return [
            'lat' => 'float',
            'lng' => 'float',
            'speed' => 'float',
            'heading' => 'float',
            'fuel_level_pct' => 'float',
            'engine_temp_c' => 'float',
            'battery_volts' => 'float',
            'tire_pressure_psi' => 'float',
            'recorded_at' => 'datetime',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function scopeBetweenDates(Builder $query, ?string $from, ?string $to): Builder
    {
        if ($from) {
            $query->where('recorded_at', '>=', $from);
        }

        if ($to) {
            $query->where('recorded_at', '<=', $to);
        }

        return $query;
    }
}
