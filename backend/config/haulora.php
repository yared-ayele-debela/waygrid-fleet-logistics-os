<?php

return [
    'gps_ingest_api_key' => env('GPS_INGEST_API_KEY', 'haulora-gps-device-secret-key'),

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
