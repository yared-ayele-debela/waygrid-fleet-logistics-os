<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ShipmentNotificationSubscription extends Model
{
    use HasFactory;
    use HasPublicUlid;

    public const CHANNELS = ['email', 'sms', 'webhook'];

    public const EVENTS = ['pickup', 'delay', 'delivery'];

    protected $fillable = [
        'public_id',
        'shipment_id',
        'channel',
        'recipient',
        'recipient_name',
        'webhook_secret',
        'events',
        'enabled',
        'created_by',
    ];

    protected $hidden = [
        'webhook_secret',
    ];

    protected function casts(): array
    {
        return [
            'events' => 'array',
            'enabled' => 'boolean',
            'webhook_secret' => 'encrypted',
        ];
    }

    public function subscribesTo(string $event): bool
    {
        return $this->enabled && in_array($event, $this->events ?? [], true);
    }

    public function shipment(): BelongsTo
    {
        return $this->belongsTo(Shipment::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function logs(): HasMany
    {
        return $this->hasMany(ShipmentNotificationLog::class, 'subscription_id');
    }
}
