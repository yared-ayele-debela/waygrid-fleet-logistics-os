<?php

namespace App\Models;

use App\Enums\WorkOrderStatus;
use App\Traits\HasPublicUlid;
use App\Traits\QueryFilter;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

class WorkOrder extends Model
{
    use HasFactory;
    use HasPublicUlid;
    use LogsActivity;
    use QueryFilter;
    use SoftDeletes;

    protected $fillable = [
        'public_id',
        'code',
        'vehicle_id',
        'title',
        'category',
        'priority',
        'status',
        'cost',
        'vendor',
        'mechanic',
        'notes',
        'opened_at',
        'scheduled_at',
        'closed_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => WorkOrderStatus::class,
            'cost' => 'float',
            'opened_at' => 'datetime',
            'scheduled_at' => 'datetime',
            'closed_at' => 'datetime',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly(['status', 'cost', 'scheduled_at', 'closed_at'])
            ->logOnlyDirty()
            ->useLogName('maintenance');
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }
}
