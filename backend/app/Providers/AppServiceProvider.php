<?php

namespace App\Providers;

use App\Models\Alert;
use App\Models\CompanySetting;
use App\Models\Depot;
use App\Models\DispatchAssignment;
use App\Models\Driver;
use App\Models\FreightUnit;
use App\Models\FuelLog;
use App\Models\Geofence;
use App\Models\Integration;
use App\Models\Location;
use App\Models\MaintenanceSchedule;
use App\Models\ProofOfDelivery;
use App\Models\Shipment;
use App\Models\ShipmentDocument;
use App\Models\ShipmentStop;
use App\Models\ShipmentTrackingLink;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleLatestPosition;
use App\Models\WorkOrder;
use App\Policies\DispatchPolicy;
use App\Support\FleetCache;
use Dedoc\Scramble\Scramble;
use Dedoc\Scramble\Support\Generator\OpenApi;
use Dedoc\Scramble\Support\Generator\SecurityScheme;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(FleetCache::class);
    }

    public function boot(): void
    {
        $this->registerCacheInvalidation();

        Gate::policy(DispatchAssignment::class, DispatchPolicy::class);

        Gate::define('viewApiDocs', function (?User $user = null): bool {
            return app()->environment(['local', 'testing'])
                || ($user !== null && $user->hasRole('admin'));
        });

        RateLimiter::for('auth', function (Request $request): Limit {
            $email = strtolower((string) $request->input('email', 'guest'));

            return Limit::perMinute(10)->by($email.'|'.$request->ip());
        });

        RateLimiter::for('gps-ingest', function (Request $request): Limit {
            $key = (string) ($request->header('X-GPS-API-Key') ?: $request->ip());

            return Limit::perMinute(180)->by($key);
        });

        RateLimiter::for('api', function (Request $request): Limit {
            return Limit::perMinute(120)->by((string) ($request->user()?->id ?: $request->ip()));
        });

        RateLimiter::for('public-tracking', function (Request $request): Limit {
            return Limit::perMinute(60)->by($request->ip());
        });

        RateLimiter::for('public-subscribe', function (Request $request): Limit {
            return Limit::perMinute(10)->by($request->ip().'|'.(string) $request->route('token'));
        });

        Scramble::configure()
            ->withDocumentTransformers(function (OpenApi $openApi): void {
                $openApi->secure(
                    SecurityScheme::http('bearer', 'Sanctum Token')
                );
            });

        ResetPassword::createUrlUsing(function (object $notifiable, string $token): string {
            $frontendUrl = rtrim((string) env('FRONTEND_URL', 'http://localhost:5173'), '/');

            return sprintf(
                '%s/reset-password?token=%s&email=%s',
                $frontendUrl,
                urlencode($token),
                urlencode((string) $notifiable->getEmailForPasswordReset())
            );
        });
    }

    /**
     * Automatically invalidate versioned Redis cache namespaces whenever
     * underlying fleet entities are created, updated, or deleted.
     */
    private function registerCacheInvalidation(): void
    {
        $cache = fn (): FleetCache => app(FleetCache::class);

        $onShipmentChange = static function (Shipment $shipment) use ($cache): void {
            $fleetCache = $cache();
            $fleetCache->invalidate(
                FleetCache::NS_DASHBOARD,
                FleetCache::NS_REPORTS,
                FleetCache::NS_TRACKING_LIVE,
            );
            $fleetCache->forgetPublicTrackingForShipment($shipment);
        };
        Shipment::saved($onShipmentChange);
        Shipment::deleted($onShipmentChange);

        $onVehicleChange = static function () use ($cache): void {
            $cache()->invalidate(
                FleetCache::NS_DASHBOARD,
                FleetCache::NS_REPORTS,
                FleetCache::NS_TRACKING_LIVE,
                FleetCache::NS_MAINTENANCE,
                FleetCache::NS_REFERENCE,
            );
        };
        Vehicle::saved($onVehicleChange);
        Vehicle::deleted($onVehicleChange);

        $onDriverChange = static function () use ($cache): void {
            $cache()->invalidate(
                FleetCache::NS_REPORTS,
                FleetCache::NS_TRACKING_LIVE,
            );
        };
        Driver::saved($onDriverChange);
        Driver::deleted($onDriverChange);

        $onAlertChange = static function () use ($cache): void {
            $cache()->invalidate(FleetCache::NS_DASHBOARD);
        };
        Alert::saved($onAlertChange);
        Alert::deleted($onAlertChange);

        $onFuelChange = static function () use ($cache): void {
            $cache()->invalidateFuel();
        };
        FuelLog::saved($onFuelChange);
        FuelLog::deleted($onFuelChange);

        $onWorkOrderChange = static function () use ($cache): void {
            $cache()->invalidateMaintenance();
        };
        WorkOrder::saved($onWorkOrderChange);
        WorkOrder::deleted($onWorkOrderChange);

        $onScheduleChange = static function () use ($cache): void {
            $cache()->invalidate(FleetCache::NS_MAINTENANCE);
        };
        MaintenanceSchedule::saved($onScheduleChange);
        MaintenanceSchedule::deleted($onScheduleChange);

        $onFreightUnitChange = static function (FreightUnit $unit) use ($cache): void {
            $fleetCache = $cache();
            $fleetCache->invalidate(FleetCache::NS_DASHBOARD);
            if ($unit->shipment_id) {
                $fleetCache->forgetPublicTrackingByShipmentId((int) $unit->shipment_id);
            }
        };
        FreightUnit::saved($onFreightUnitChange);
        FreightUnit::deleted($onFreightUnitChange);

        $onShipmentChildChange = static function (ShipmentStop|ShipmentDocument|ProofOfDelivery $model) use ($cache): void {
            if ($model->shipment_id) {
                $cache()->forgetPublicTrackingByShipmentId((int) $model->shipment_id);
            }
        };
        ShipmentStop::saved($onShipmentChildChange);
        ShipmentStop::deleted($onShipmentChildChange);
        ShipmentDocument::saved($onShipmentChildChange);
        ShipmentDocument::deleted($onShipmentChildChange);
        ProofOfDelivery::saved($onShipmentChildChange);
        ProofOfDelivery::deleted($onShipmentChildChange);

        $onTrackingLinkChange = static function (ShipmentTrackingLink $link) use ($cache): void {
            if (is_string($link->token) && $link->token !== '') {
                $cache()->forgetPublicTrackingToken($link->token);
            }
        };
        ShipmentTrackingLink::saved($onTrackingLinkChange);
        ShipmentTrackingLink::deleted($onTrackingLinkChange);

        $onSettingsChange = static function () use ($cache): void {
            $cache()->invalidateSettings();
        };
        CompanySetting::saved($onSettingsChange);
        CompanySetting::deleted($onSettingsChange);
        Integration::saved($onSettingsChange);
        Integration::deleted($onSettingsChange);

        $onReferenceChange = static function () use ($cache): void {
            $cache()->invalidateReference();
        };
        Geofence::saved($onReferenceChange);
        Geofence::deleted($onReferenceChange);
        Location::saved($onReferenceChange);
        Location::deleted($onReferenceChange);

        $onDepotChange = static function () use ($cache): void {
            $cache()->invalidate(FleetCache::NS_REFERENCE, FleetCache::NS_TRACKING_LIVE);
        };
        Depot::saved($onDepotChange);
        Depot::deleted($onDepotChange);

        $onLatestPositionChange = static function (VehicleLatestPosition $pos) use ($cache): void {
            $fleetCache = $cache();
            $fleetCache->invalidateTracking();
            if ($pos->vehicle_id) {
                $fleetCache->forgetPublicTrackingForVehicle((int) $pos->vehicle_id);
            }
        };
        VehicleLatestPosition::saved($onLatestPositionChange);
        VehicleLatestPosition::deleted($onLatestPositionChange);
    }
}
