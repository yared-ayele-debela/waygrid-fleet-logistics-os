<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\DispatchController;
use App\Http\Controllers\Api\V1\DriverController;
use App\Http\Controllers\Api\V1\FreightUnitController;
use App\Http\Controllers\Api\V1\FuelLogController;
use App\Http\Controllers\Api\V1\GeofenceController;
use App\Http\Controllers\Api\V1\LeadController;
use App\Http\Controllers\Api\V1\LoadPlanController;
use App\Http\Controllers\Api\V1\MaintenanceController;
use App\Http\Controllers\Api\V1\PublicTrackingController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\SettingsController;
use App\Http\Controllers\Api\V1\ShipmentController;
use App\Http\Controllers\Api\V1\ShipmentTrackingPortalController;
use App\Http\Controllers\Api\V1\TrackingController;
use App\Http\Controllers\Api\V1\VehicleController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', fn () => response()->json([
        'data' => [
            'service' => 'Haulora API',
            'version' => 'v1',
            'status' => 'ok',
            'timestamp' => now()->toIso8601String(),
        ],
        'meta' => (object) [],
        'links' => null,
    ]));

    // Auth (public, rate limited)
    Route::prefix('auth')->middleware('throttle:auth')->group(function (): void {
        Route::post('/login', [AuthController::class, 'login'])->name('api.v1.auth.login');
        Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->name('api.v1.auth.forgot');
        Route::post('/reset-password', [AuthController::class, 'resetPassword'])->name('api.v1.auth.reset');
    });

    // Public marketing demo & newsletter lead capture (rate limited)
    Route::post('/leads', [LeadController::class, 'store'])
        ->middleware('throttle:auth')
        ->name('api.v1.leads.store');

    // Public Customer Tracking Portal (tokenized, no login required)
    Route::prefix('public/track/{token}')->middleware('throttle:public-tracking')->group(function (): void {
        Route::get('/', [PublicTrackingController::class, 'show'])
            ->name('api.v1.public.track.show');
        Route::get('/documents/bol', [PublicTrackingController::class, 'downloadBol'])
            ->name('api.v1.public.track.documents.bol');
        Route::get('/documents/pod', [PublicTrackingController::class, 'downloadPod'])
            ->name('api.v1.public.track.documents.pod');
        Route::get('/documents/{document}', [PublicTrackingController::class, 'downloadDocument'])
            ->name('api.v1.public.track.documents.download');
        Route::get('/pod/signature', [PublicTrackingController::class, 'podSignature'])
            ->name('api.v1.public.track.pod.signature');
        Route::get('/pod/photo', [PublicTrackingController::class, 'podPhoto'])
            ->name('api.v1.public.track.pod.photo');
        Route::post('/subscribe', [PublicTrackingController::class, 'subscribe'])
            ->middleware('throttle:public-subscribe')
            ->name('api.v1.public.track.subscribe');
    });

    // GPS Telemetry Device Ingest (API Key authenticated, high rate limit)
    Route::post('/tracking/positions', [TrackingController::class, 'ingestPosition'])
        ->middleware(['gps.api_key', 'throttle:gps-ingest'])
        ->name('api.v1.tracking.positions.ingest');

    // Protected API v1 routes (Sanctum SPA / Bearer token)
    Route::middleware(['auth:sanctum', 'throttle:api'])->group(function (): void {
        // Auth (authenticated)
        Route::prefix('auth')->group(function (): void {
            Route::post('/logout', [AuthController::class, 'logout'])->name('api.v1.auth.logout');
            Route::get('/me', [AuthController::class, 'me'])->name('api.v1.auth.me');
        });

        // Dashboard
        Route::prefix('dashboard')->group(function (): void {
            Route::get('/kpis', [DashboardController::class, 'kpis']);
            Route::get('/shipments-by-status', [DashboardController::class, 'shipmentsByStatus']);
            Route::get('/weekly-shipments', [DashboardController::class, 'weeklyShipments']);
            Route::get('/activity', [DashboardController::class, 'activity']);
            Route::get('/alerts', [DashboardController::class, 'alerts']);
        });
        Route::patch('/alerts/{alert}/resolve', [DashboardController::class, 'resolveAlert'])
            ->name('api.v1.alerts.resolve');

        // Vehicles + Trucks Management (Bays, Load Plans, Gantt)
        Route::apiResource('vehicles', VehicleController::class);
        Route::prefix('vehicles/{vehicle}')->group(function (): void {
            Route::get('/documents', [VehicleController::class, 'documents']);
            Route::post('/documents', [VehicleController::class, 'storeDocument']);
            Route::get('/documents/{document}/download', [VehicleController::class, 'downloadDocument'])
                ->name('api.v1.vehicles.documents.download');
            Route::get('/trips', [VehicleController::class, 'trips']);
            Route::get('/maintenance', [VehicleController::class, 'maintenance']);
            Route::get('/fuel', [VehicleController::class, 'fuel']);
            Route::get('/telemetry', [VehicleController::class, 'telemetry']);

            Route::get('/bays', [LoadPlanController::class, 'vehicleBays']);
            Route::get('/load-plans', [LoadPlanController::class, 'vehicleLoadPlans']);
            Route::get('/gantt', [LoadPlanController::class, 'vehicleGantt']);
        });

        // Load Planning
        Route::prefix('load-plans')->group(function (): void {
            Route::post('/', [LoadPlanController::class, 'store']);
            Route::get('/{load_plan}', [LoadPlanController::class, 'show']);
            Route::put('/{load_plan}', [LoadPlanController::class, 'update']);
            Route::delete('/{load_plan}', [LoadPlanController::class, 'destroy']);
            Route::post('/{load_plan}/assignments', [LoadPlanController::class, 'storeAssignment']);
            Route::delete('/{load_plan}/assignments/{assignment}', [LoadPlanController::class, 'destroyAssignment']);
            Route::post('/{load_plan}/clear', [LoadPlanController::class, 'clear']);
            Route::post('/{load_plan}/duplicate', [LoadPlanController::class, 'duplicate']);
            Route::post('/{load_plan}/mark-loaded', [LoadPlanController::class, 'markLoaded']);
            Route::get('/{load_plan}/balance', [LoadPlanController::class, 'balance']);
        });

        // Dispatch (Kanban)
        Route::prefix('dispatch')->group(function (): void {
            Route::get('/board', [DispatchController::class, 'board']);
            Route::post('/assign', [DispatchController::class, 'assign']);
            Route::patch('/{dispatch}/move', [DispatchController::class, 'move']);
            Route::post('/{dispatch}/resend-to-driver', [DispatchController::class, 'resendToDriver']);
        });

        // Drivers
        Route::apiResource('drivers', DriverController::class);
        Route::prefix('drivers/{driver}')->group(function (): void {
            Route::get('/trips', [DriverController::class, 'trips']);
            Route::get('/hours-of-service', [DriverController::class, 'hoursOfService']);
            Route::get('/violations', [DriverController::class, 'violations']);
            Route::patch('/violations/{violation}/resolve', [DriverController::class, 'resolveViolation']);
        });

        // Shipments, Locations & nested Freight Units
        Route::get('/locations', [ShipmentController::class, 'locations']);
        Route::apiResource('shipments', ShipmentController::class);
        Route::prefix('shipments/{shipment}')->group(function (): void {
            Route::patch('/status', [ShipmentController::class, 'updateStatus']);
            Route::get('/timeline', [ShipmentController::class, 'timeline']);
            Route::post('/proof-of-delivery', [ShipmentController::class, 'storeProofOfDelivery']);
            Route::post('/documents', [ShipmentController::class, 'storeDocument']);
            Route::get('/documents/{document}/download', [ShipmentController::class, 'downloadDocument'])
                ->name('api.v1.shipments.documents.download');

            // Customer Tracking Portal Link, Stops & Automated Notifications
            Route::get('/tracking-portal', [ShipmentTrackingPortalController::class, 'overview']);
            Route::post('/tracking-link', [ShipmentTrackingPortalController::class, 'createOrRotateLink']);
            Route::patch('/tracking-link', [ShipmentTrackingPortalController::class, 'updateLink']);
            Route::delete('/tracking-link', [ShipmentTrackingPortalController::class, 'revokeLink']);

            Route::get('/stops', [ShipmentTrackingPortalController::class, 'stopsIndex']);
            Route::post('/stops', [ShipmentTrackingPortalController::class, 'stopsStore']);
            Route::patch('/stops/{stop}', [ShipmentTrackingPortalController::class, 'stopsUpdate']);
            Route::delete('/stops/{stop}', [ShipmentTrackingPortalController::class, 'stopsDestroy']);

            Route::get('/notifications', [ShipmentTrackingPortalController::class, 'notificationsIndex']);
            Route::post('/notifications', [ShipmentTrackingPortalController::class, 'notificationsStore']);
            Route::patch('/notifications/{subscription}', [ShipmentTrackingPortalController::class, 'notificationsUpdate']);
            Route::delete('/notifications/{subscription}', [ShipmentTrackingPortalController::class, 'notificationsDestroy']);
            Route::post('/notifications/{subscription}/test', [ShipmentTrackingPortalController::class, 'notificationsTest']);

            Route::get('/freight-units', [ShipmentController::class, 'freightUnitsIndex']);
            Route::post('/freight-units', [ShipmentController::class, 'freightUnitsStore']);
            Route::get('/freight-units/{freight_unit}', [ShipmentController::class, 'freightUnitsShow']);
            Route::put('/freight-units/{freight_unit}', [ShipmentController::class, 'freightUnitsUpdate']);
            Route::patch('/freight-units/{freight_unit}', [ShipmentController::class, 'freightUnitsUpdate']);
            Route::delete('/freight-units/{freight_unit}', [ShipmentController::class, 'freightUnitsDestroy']);
        });

        // Global Freight Units & Customer Tracking Portals Overview
        Route::get('/freight-units', [FreightUnitController::class, 'index']);
        Route::get('/tracking-portals', [ShipmentTrackingPortalController::class, 'index']);

        // Tracking & Geofences
        Route::prefix('tracking')->group(function (): void {
            Route::get('/vehicles', [TrackingController::class, 'vehicles']);
            Route::get('/vehicles/{vehicle}/history', [TrackingController::class, 'history']);
        });
        Route::apiResource('geofences', GeofenceController::class);

        // Maintenance
        Route::prefix('maintenance')->group(function (): void {
            Route::get('/calendar', [MaintenanceController::class, 'calendar']);
            Route::get('/reminders', [MaintenanceController::class, 'reminders']);
            Route::get('/cost-per-vehicle', [MaintenanceController::class, 'costPerVehicle']);
        });
        Route::get('/work-orders', [MaintenanceController::class, 'workOrdersIndex']);
        Route::post('/work-orders', [MaintenanceController::class, 'workOrdersStore']);
        Route::get('/work-orders/{work_order}', [MaintenanceController::class, 'workOrdersShow']);
        Route::put('/work-orders/{work_order}', [MaintenanceController::class, 'workOrdersUpdate']);
        Route::patch('/work-orders/{work_order}', [MaintenanceController::class, 'workOrdersUpdate']);
        Route::delete('/work-orders/{work_order}', [MaintenanceController::class, 'workOrdersDestroy']);

        Route::get('/maintenance-schedules', [MaintenanceController::class, 'schedulesIndex']);
        Route::post('/maintenance-schedules', [MaintenanceController::class, 'schedulesStore']);
        Route::get('/maintenance-schedules/{maintenance_schedule}', [MaintenanceController::class, 'schedulesShow']);
        Route::put('/maintenance-schedules/{maintenance_schedule}', [MaintenanceController::class, 'schedulesUpdate']);
        Route::patch('/maintenance-schedules/{maintenance_schedule}', [MaintenanceController::class, 'schedulesUpdate']);
        Route::delete('/maintenance-schedules/{maintenance_schedule}', [MaintenanceController::class, 'schedulesDestroy']);

        // Fuel & Costs
        Route::apiResource('fuel-logs', FuelLogController::class);
        Route::prefix('fuel')->group(function (): void {
            Route::get('/cost-per-km', [FuelLogController::class, 'costPerKm']);
            Route::get('/anomalies', [FuelLogController::class, 'anomalies']);
        });

        // Reports & Analytics
        Route::prefix('reports')->group(function (): void {
            Route::get('/utilization', [ReportController::class, 'utilization']);
            Route::get('/on-time-rate', [ReportController::class, 'onTimeRate']);
            Route::get('/cost-breakdown', [ReportController::class, 'costBreakdown']);
            Route::get('/driver-ranking', [ReportController::class, 'driverRanking']);
            Route::get('/exports', [ReportController::class, 'exportsIndex'])
                ->name('api.v1.reports.exports.index');
            Route::get('/exports/{export}/download', [ReportController::class, 'downloadExport'])
                ->name('api.v1.reports.exports.download');
            Route::get('/{type}/export', [ReportController::class, 'export']);
        });

        // Settings
        Route::get('/settings/company', [SettingsController::class, 'showCompany']);
        Route::put('/settings/company', [SettingsController::class, 'updateCompany']);

        Route::get('/depots', [SettingsController::class, 'depotsIndex']);
        Route::post('/depots', [SettingsController::class, 'depotsStore']);
        Route::get('/depots/{depot}', [SettingsController::class, 'depotsShow']);
        Route::put('/depots/{depot}', [SettingsController::class, 'depotsUpdate']);
        Route::delete('/depots/{depot}', [SettingsController::class, 'depotsDestroy']);

        Route::get('/users', [SettingsController::class, 'usersIndex']);
        Route::post('/users', [SettingsController::class, 'usersStore']);
        Route::get('/users/{user}', [SettingsController::class, 'usersShow']);
        Route::put('/users/{user}', [SettingsController::class, 'usersUpdate']);
        Route::put('/users/{user}/role', [SettingsController::class, 'usersUpdateRole']);
        Route::delete('/users/{user}', [SettingsController::class, 'usersDestroy']);

        Route::get('/notification-rules', [SettingsController::class, 'notificationRulesIndex']);
        Route::post('/notification-rules', [SettingsController::class, 'notificationRulesStore']);
        Route::get('/notification-rules/{notification_rule}', [SettingsController::class, 'notificationRulesShow']);
        Route::put('/notification-rules/{notification_rule}', [SettingsController::class, 'notificationRulesUpdate']);
        Route::delete('/notification-rules/{notification_rule}', [SettingsController::class, 'notificationRulesDestroy']);

        Route::get('/integrations', [SettingsController::class, 'integrationsIndex']);
        Route::put('/integrations/{provider}', [SettingsController::class, 'integrationsUpdate']);
        Route::post('/integrations/{provider}/sync', [SettingsController::class, 'integrationsSync']);
    });
});
