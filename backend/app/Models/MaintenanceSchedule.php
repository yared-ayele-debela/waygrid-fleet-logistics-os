<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use App\Traits\QueryFilter;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class MaintenanceSchedule extends Model
{
    use HasFactory;
    use HasPublicUlid;
    use QueryFilter;
    use SoftDeletes;

    protected $fillable = [
        'public_id',
        'vehicle_id',
        'type',
        'interval_km',
        'interval_days',
        'last_done_at',
        'last_done_odometer_km',
        'next_due_at',
        'next_due_km',
    ];

    protected function casts(): array
    {
        return [
            'interval_km' => 'integer',
            'interval_days' => 'integer',
            'last_done_at' => 'datetime',
            'last_done_odometer_km' => 'integer',
            'next_due_at' => 'datetime',
            'next_due_km' => 'integer',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
