<?php

return [
    'gps_ingest_api_key' => env('GPS_INGEST_API_KEY', 'haulora-gps-device-secret-key'),

    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),

    'tracking' => [
        'default_expiry_days' => (int) env('TRACKING_LINK_EXPIRY_DAYS', 30),
    ],

    'notifications' => [
        'sms_driver' => env('SMS_DRIVER', 'log'), // log | twilio | webhook
        'twilio_sid' => env('TWILIO_ACCOUNT_SID'),
        'twilio_token' => env('TWILIO_AUTH_TOKEN'),
        'twilio_from' => env('TWILIO_FROM'),
        'sms_webhook_url' => env('SMS_WEBHOOK_URL'),
        'webhook_timeout_seconds' => (int) env('WEBHOOK_TIMEOUT_SECONDS', 10),
    ],

    'pagination' => [
        'default_per_page' => 15,
        'max_per_page' => 100,
    ],

    'compliance' => [
        'document_expiry_warning_days' => 30,
        'license_expiry_warning_days' => 30,
        'driver_weekly_hours_limit' => 60.0,
        'fuel_anomaly_multiplier' => 1.30,
    ],

    'cache' => [
        'enabled' => (bool) env('HAULORA_CACHE_ENABLED', true),
        'ttl' => [
            'dashboard' => (int) env('CACHE_TTL_DASHBOARD', 45),
            'tracking_live' => (int) env('CACHE_TTL_TRACKING_LIVE', 5),
            'public_tracking' => (int) env('CACHE_TTL_PUBLIC_TRACKING', 15),
            'reports' => (int) env('CACHE_TTL_REPORTS', 180),
            'fuel_analytics' => (int) env('CACHE_TTL_FUEL_ANALYTICS', 180),
            'maintenance_analytics' => (int) env('CACHE_TTL_MAINTENANCE_ANALYTICS', 180),
            'settings' => (int) env('CACHE_TTL_SETTINGS', 1800),
            'reference' => (int) env('CACHE_TTL_REFERENCE', 900),
        ],
        'locks' => [
            'dispatch_assign_seconds' => (int) env('CACHE_LOCK_DISPATCH_SECONDS', 10),
            'dispatch_wait_seconds' => (int) env('CACHE_LOCK_DISPATCH_WAIT_SECONDS', 3),
        ],
    ],
];
