<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use App\Traits\QueryFilter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class FreightUnit extends Model
{
    use HasFactory;
    use HasPublicUlid;
    use QueryFilter;
    use SoftDeletes;

    protected $fillable = [
        'public_id',
        'reference',
        'shipment_id',
        'description',
        'weight_kg',
        'pallets',
        'route_code',
        'status',
        'fragile',
        'temperature_controlled',
        'priority',
    ];

    protected function casts(): array
    {
        return [
            'weight_kg' => 'float',
            'pallets' => 'integer',
            'fragile' => 'boolean',
            'temperature_controlled' => 'boolean',
        ];
    }

    public function shipment(): BelongsTo
    {
        return $this->belongsTo(Shipment::class);
    }

    public function loadPlanAssignments(): HasMany
    {
        return $this->hasMany(LoadPlanAssignment::class);
    }

    public function scopeUnassigned(Builder $query): Builder
    {
        return $query->whereDoesntHave('loadPlanAssignments');
    }
}
