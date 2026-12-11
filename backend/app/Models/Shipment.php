<?php

namespace App\Models;

use App\Enums\ShipmentStatus;
use App\Traits\HasPublicUlid;
use App\Traits\QueryFilter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

class Shipment extends Model
{
    use HasFactory;
    use HasPublicUlid;
    use LogsActivity;
    use QueryFilter;
    use SoftDeletes;

    protected $fillable = [
        'public_id',
        'reference',
        'origin_id',
        'destination_id',
        'customer_name',
        'status',
        'progress_percent',
        'vehicle_id',
        'driver_id',
        'scheduled_start',
        'scheduled_end',
        'actual_start',
        'actual_end',
        'dispatcher_id',
        'distance_km',
        'revenue',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'status' => ShipmentStatus::class,
            'progress_percent' => 'integer',
            'scheduled_start' => 'datetime',
            'scheduled_end' => 'datetime',
            'actual_start' => 'datetime',
            'actual_end' => 'datetime',
            'distance_km' => 'float',
            'revenue' => 'float',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly(['status', 'vehicle_id', 'driver_id', 'progress_percent', 'scheduled_start', 'scheduled_end'])
            ->logOnlyDirty()
            ->useLogName('shipments');
    }

    public function origin(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'origin_id');
    }

    public function destination(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'destination_id');
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function dispatcher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dispatcher_id');
    }

    public function freightUnits(): HasMany
    {
        return $this->hasMany(FreightUnit::class);
    }

    public function loadPlans(): HasMany
    {
        return $this->hasMany(LoadPlan::class);
    }

    public function dispatchAssignment(): HasOne
    {
        return $this->hasOne(DispatchAssignment::class);
    }

    public function proofOfDelivery(): HasOne
    {
        return $this->hasOne(ProofOfDelivery::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(ShipmentDocument::class);
    }

    public function alerts(): HasMany
    {
        return $this->hasMany(Alert::class);
    }

    public function trackingLinks(): HasMany
    {
        return $this->hasMany(ShipmentTrackingLink::class);
    }

    public function activeTrackingLink(): HasOne
    {
        return $this->hasOne(ShipmentTrackingLink::class)
            ->where('is_active', true)
            ->whereNull('revoked_at')
            ->latestOfMany();
    }

    public function stops(): HasMany
    {
        return $this->hasMany(ShipmentStop::class)->orderBy('sequence');
    }

    public function notificationSubscriptions(): HasMany
    {
        return $this->hasMany(ShipmentNotificationSubscription::class)->latest();
    }

    public function notificationLogs(): HasMany
    {
        return $this->hasMany(ShipmentNotificationLog::class)->latest();
    }

    public function scopeOverlappingWindow(Builder $query, mixed $start, mixed $end): Builder
    {
        return $query
            ->whereNotIn('status', [ShipmentStatus::Delivered->value, ShipmentStatus::Cancelled->value])
            ->where('scheduled_start', '<', $end)
            ->where('scheduled_end', '>', $start);
    }
}
