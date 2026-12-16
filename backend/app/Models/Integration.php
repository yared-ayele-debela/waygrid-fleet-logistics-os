<?php

namespace App\Models;

use App\Traits\HasPublicUlid;
use Illuminate\Database\Eloquent\Model;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

class Integration extends Model
{
    use HasPublicUlid;
    use LogsActivity;

    protected $fillable = [
        'public_id',
        'provider',
        'name',
        'category',
        'description',
        'enabled',
        'endpoint_url',
        'credentials',
        'settings',
        'last_synced_at',
        'last_sync_status',
        'last_sync_message',
        'last_sync_records',
    ];

    protected $hidden = [
        'credentials',
    ];

    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'credentials' => 'encrypted:array',
            'settings' => 'array',
            'last_synced_at' => 'datetime',
            'last_sync_records' => 'integer',
        ];
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly(['provider', 'enabled', 'endpoint_url', 'last_sync_status'])
            ->logOnlyDirty()
            ->useLogName('integrations');
    }

    /**
     * Return non-sensitive credential presence flags and masked last-4 hints.
     *
     * @return array<string, mixed>
     */
    public function maskedCredentials(): array
    {
        $creds = is_array($this->credentials) ? $this->credentials : [];
        $apiKey = isset($creds['api_key']) && is_string($creds['api_key']) ? $creds['api_key'] : '';
        $webhookSecret = isset($creds['webhook_secret']) && is_string($creds['webhook_secret']) ? $creds['webhook_secret'] : '';

        return [
            'has_api_key' => $apiKey !== '',
            'api_key_hint' => $apiKey !== '' ? self::maskSecret($apiKey) : null,
            'has_webhook_secret' => $webhookSecret !== '',
            'webhook_secret_hint' => $webhookSecret !== '' ? self::maskSecret($webhookSecret) : null,
        ];
    }

    private static function maskSecret(string $secret): string
    {
        $trimmed = trim($secret);
        if (strlen($trimmed) <= 4) {
            return '••••';
        }

        return '••••'.substr($trimmed, -4);
    }
}
