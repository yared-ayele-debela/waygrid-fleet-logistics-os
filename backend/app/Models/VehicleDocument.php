<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VehicleDocument extends Model
{
    use HasFactory;
    use HasPublicUlid;

    protected $fillable = [
        'public_id',
        'vehicle_id',
        'type',
        'name',
        'file_path',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'date',
        ];
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function scopeExpiringWithin(Builder $query, int $days = 30): Builder
    {
        return $query->whereDate('expires_at', '<=', now()->addDays($days));
    }
}
