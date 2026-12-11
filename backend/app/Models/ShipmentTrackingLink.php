<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class ShipmentTrackingLink extends Model
{
    use HasFactory;
    use HasPublicUlid;

    protected $fillable = [
        'public_id',
        'shipment_id',
        'token',
        'is_active',
        'allow_documents',
        'expires_at',
        'revoked_at',
        'view_count',
        'last_viewed_at',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'allow_documents' => 'boolean',
            'expires_at' => 'datetime',
            'revoked_at' => 'datetime',
            'view_count' => 'integer',
            'last_viewed_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $link): void {
            if (empty($link->token)) {
                $link->token = self::generateToken();
            }
        });
    }

    public static function generateToken(): string
    {
        return Str::random(40);
    }

    public function isAccessible(): bool
    {
        if (! $this->is_active || $this->revoked_at !== null) {
            return false;
        }

        if ($this->expires_at !== null && $this->expires_at->isPast()) {
            return false;
        }

        return true;
    }

    public function shareUrl(): string
    {
        $frontendUrl = rtrim((string) config('haulora.frontend_url', env('FRONTEND_URL', 'http://localhost:5173')), '/');

        return "{$frontendUrl}/track/{$this->token}";
    }

    public function shipment(): BelongsTo
    {
        return $this->belongsTo(Shipment::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
