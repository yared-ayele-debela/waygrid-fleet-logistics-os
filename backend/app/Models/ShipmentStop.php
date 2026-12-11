<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ShipmentStop extends Model
{
    use HasFactory;
    use HasPublicUlid;

    public const TYPES = ['pickup', 'waypoint', 'customs', 'rest', 'delivery'];

    public const STATUSES = ['pending', 'approaching', 'arrived', 'completed', 'delayed', 'skipped'];

    protected $fillable = [
        'public_id',
        'shipment_id',
        'sequence',
        'type',
        'location_id',
        'name',
        'address',
        'city',
        'country',
        'lat',
        'lng',
        'status',
        'planned_arrival_at',
        'planned_departure_at',
        'actual_arrival_at',
        'actual_departure_at',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'sequence' => 'integer',
            'lat' => 'float',
            'lng' => 'float',
            'planned_arrival_at' => 'datetime',
            'planned_departure_at' => 'datetime',
            'actual_arrival_at' => 'datetime',
            'actual_departure_at' => 'datetime',
        ];
    }

    public function shipment(): BelongsTo
    {
        return $this->belongsTo(Shipment::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }
}
