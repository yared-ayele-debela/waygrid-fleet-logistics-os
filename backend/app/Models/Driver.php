<?php

namespace App\Models;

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

class Driver extends Model
{
    use HasFactory;
    use HasPublicUlid;
    use LogsActivity;
    use QueryFilter;
    use SoftDeletes;

    protected $fillable = [
        'public_id',
        'user_id',
        'depot_id',
        'license_number',
        'license_class',
        'license_expires_at',
        'phone',
        'status',
        'performance_score',
        'hours_this_week',
    ];

    protected function casts(): array
    {
        return [
            'license_expires_at' => 'date',
            'performance_score' => 'integer',
            'hours_this_week' => 'float',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly(['status', 'license_expires_at', 'hours_this_week', 'performance_score'])
            ->logOnlyDirty()
            ->useLogName('drivers');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function depot(): BelongsTo
    {
        return $this->belongsTo(Depot::class);
    }

    public function currentVehicle(): HasOne
    {
        return $this->hasOne(Vehicle::class, 'current_driver_id');
    }

    public function shipments(): HasMany
    {
        return $this->hasMany(Shipment::class);
    }

    public function dispatchAssignments(): HasMany
    {
        return $this->hasMany(DispatchAssignment::class);
    }

    public function fuelLogs(): HasMany
    {
        return $this->hasMany(FuelLog::class);
    }

    public function violations(): HasMany
    {
        return $this->hasMany(DriverViolation::class);
    }

    public function scopeLicenseExpiringWithin(Builder $query, int $days = 30): Builder
    {
        return $query->whereDate('license_expires_at', '<=', now()->addDays($days));
    }

    public function scopeAvailable(Builder $query): Builder
    {
        return $query->whereIn('status', ['available', 'on_duty']);
    }

    public function isLicenseValid(): bool
    {
        return $this->license_expires_at !== null && $this->license_expires_at->endOfDay()->isFuture();
    }
}
