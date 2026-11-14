<?php

namespace App\Models;

use App\Enums\VehicleStatus;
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

class Vehicle extends Model
{
    use HasFactory;
    use HasPublicUlid;
    use LogsActivity;
    use QueryFilter;
    use SoftDeletes;

    protected $fillable = [
        'public_id',
        'plate',
        'make',
        'model',
        'type',
        'capacity_kg',
        'pallet_capacity',
        'bay_layout_id',
        'status',
        'depot_id',
        'odometer_km',
        'current_driver_id',
        'vin',
        'year',
        'fuel_type',
    ];

    protected function casts(): array
    {
        return [
            'status' => VehicleStatus::class,
            'capacity_kg' => 'float',
            'pallet_capacity' => 'integer',
            'odometer_km' => 'integer',
            'year' => 'integer',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly(['plate', 'status', 'depot_id', 'current_driver_id', 'odometer_km'])
            ->logOnlyDirty()
            ->useLogName('vehicles');
    }

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function bayLayout(): BelongsTo
    {
        return $this->belongsTo(BayLayout::class);
    }

    public function currentDriver(): BelongsTo
    {
        return $this->belongsTo(Driver::class, 'current_driver_id');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(VehicleDocument::class);
    }

    public function shipments(): HasMany
    {
        return $this->hasMany(Shipment::class);
    }

    public function loadPlans(): HasMany
    {
        return $this->hasMany(LoadPlan::class);
    }

    public function dispatchAssignments(): HasMany
    {
        return $this->hasMany(DispatchAssignment::class);
    }

    public function gpsPositions(): HasMany
    {
        return $this->hasMany(GpsPosition::class);
    }

    public function latestPosition(): HasOne
    {
        return $this->hasOne(VehicleLatestPosition::class);
    }

    public function maintenanceSchedules(): HasMany
    {
        return $this->hasMany(MaintenanceSchedule::class);
    }

    public function workOrders(): HasMany
    {
        return $this->hasMany(WorkOrder::class);
    }

    public function fuelLogs(): HasMany
    {
        return $this->hasMany(FuelLog::class);
    }

    public function alerts(): HasMany
    {
        return $this->hasMany(Alert::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->whereIn('status', [
            VehicleStatus::Available->value,
            VehicleStatus::InTransit->value,
            VehicleStatus::Loading->value,
        ]);
    }
}
