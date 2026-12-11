<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ShipmentNotificationLog extends Model
{
    use HasFactory;
    use HasPublicUlid;

    protected $fillable = [
        'public_id',
        'shipment_id',
        'subscription_id',
        'event',
        'channel',
        'recipient',
        'status',
        'payload',
        'response_code',
        'response_body',
        'sent_at',
    ];

    protected function casts(): array
    {
        return [
            'payload' => 'array',
            'response_code' => 'integer',
            'sent_at' => 'datetime',
        ];
    }

    public function shipment(): BelongsTo
    {
        return $this->belongsTo(Shipment::class);
    }

    public function subscription(): BelongsTo
    {
        return $this->belongsTo(ShipmentNotificationSubscription::class, 'subscription_id');
    }
}
