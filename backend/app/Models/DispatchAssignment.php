<?php

namespace App\Models;

use App\Enums\DispatchStatus;
use App\Traits\HasPublicUlid;
use App\Traits\QueryFilter;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

class DispatchAssignment extends Model
{
    use HasFactory;
    use HasPublicUlid;
    use LogsActivity;
    use QueryFilter;
    use SoftDeletes;

    protected $fillable = [
        'public_id',
        'shipment_id',
        'driver_id',
        'vehicle_id',
        'status',
        'sent_to_driver_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => DispatchStatus::class,
            'sent_to_driver_at' => 'datetime',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly(['shipment_id', 'driver_id', 'vehicle_id', 'status', 'sent_to_driver_at'])
            ->logOnlyDirty()
            ->useLogName('dispatch');
    }

    public function shipment(): BelongsTo
    {
        return $this->belongsTo(Shipment::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
