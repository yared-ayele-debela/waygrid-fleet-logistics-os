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
];
