<?php

namespace App\Services;

use App\Enums\ShipmentStatus;
use App\Models\Alert;
use App\Models\FreightUnit;
use App\Models\FuelLog;
use App\Models\Shipment;
use App\Models\User;
use App\Models\Vehicle;
use App\Support\FleetCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Spatie\Activitylog\Models\Activity;

class DashboardService
{
    public function __construct(
        private readonly FleetCache $cache,
    ) {}

    /**
     * Compute Dashboard KPIs with % trends comparing current window vs previous window.
     *
     * @return array<string, mixed>
     */
    public function getKpis(int $days = 30, ?string $region = null): array
    {
        return $this->cache->remember(
            FleetCache::NS_DASHBOARD,
            FleetCache::keyFromParams('kpis', ['days' => $days, 'region' => $region]),
            fn (): array => $this->computeKpis($days, $region),
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function computeKpis(int $days = 30, ?string $region = null): array
    {
        $now = Carbon::now();
        $currentStart = (clone $now)->subDays($days);
        $previousStart = (clone $currentStart)->subDays($days);

        $vehicleQuery = Vehicle::query();
        if ($region !== null) {
            $vehicleQuery->whereHas('depot', fn (Builder $q) => $q->where('region', $region));
        }

        $totalTrucks = (clone $vehicleQuery)->count();
        $activeTrucks = (clone $vehicleQuery)->active()->count();

        $shipmentQuery = Shipment::query();
        if ($region !== null) {
            $shipmentQuery->whereHas('origin', fn (Builder $q) => $q->where('region', $region));
        }

        $currentDelivered = (clone $shipmentQuery)->where('status', ShipmentStatus::Delivered->value)
            ->where('scheduled_start', '>=', $currentStart)->count();
        $currentDelayed = (clone $shipmentQuery)->where('status', ShipmentStatus::Delayed->value)
            ->where('scheduled_start', '>=', $currentStart)->count();
        $currentOnTimePct = ($currentDelivered + $currentDelayed) > 0
            ? round(($currentDelivered / ($currentDelivered + $currentDelayed)) * 100, 1)
            : 100.0;

        $prevDelivered = (clone $shipmentQuery)->where('status', ShipmentStatus::Delivered->value)
            ->whereBetween('scheduled_start', [$previousStart, $currentStart])->count();
        $prevDelayed = (clone $shipmentQuery)->where('status', ShipmentStatus::Delayed->value)
            ->whereBetween('scheduled_start', [$previousStart, $currentStart])->count();
        $prevOnTimePct = ($prevDelivered + $prevDelayed) > 0
            ? round(($prevDelivered / ($prevDelivered + $prevDelayed)) * 100, 1)
            : $currentOnTimePct;

        $currentWeight = (float) FreightUnit::whereHas('shipment', function (Builder $q) use ($currentStart, $region): void {
            $q->where('scheduled_start', '>=', $currentStart);
            if ($region !== null) {
                $q->whereHas('origin', fn (Builder $oq) => $oq->where('region', $region));
            }
        })->sum('weight_kg');

        $prevWeight = (float) FreightUnit::whereHas('shipment', function (Builder $q) use ($previousStart, $currentStart, $region): void {
            $q->whereBetween('scheduled_start', [$previousStart, $currentStart]);
            if ($region !== null) {
                $q->whereHas('origin', fn (Builder $oq) => $oq->where('region', $region));
            }
        })->sum('weight_kg');

        $alertQuery = Alert::query();
        if ($region !== null) {
            $alertQuery->where(function (Builder $q) use ($region): void {
                $q->whereHas('vehicle.depot', fn (Builder $dq) => $dq->where('region', $region))
                    ->orWhereHas('shipment.origin', fn (Builder $oq) => $oq->where('region', $region));
            });
        }

        $openAlerts = (clone $alertQuery)->unresolved()->count();
        $prevAlerts = (clone $alertQuery)->whereBetween('created_at', [$previousStart, $currentStart])->count();

        $fuelQuery = FuelLog::query();
        if ($region !== null) {
            $fuelQuery->whereHas('vehicle.depot', fn (Builder $dq) => $dq->where('region', $region));
        }

        $currentFuel = (float) (clone $fuelQuery)->where('filled_at', '>=', $currentStart)->sum('cost');
        $prevFuel = (float) (clone $fuelQuery)->whereBetween('filled_at', [$previousStart, $currentStart])->sum('cost');

        $currentRevenue = (float) (clone $shipmentQuery)->where('scheduled_start', '>=', $currentStart)
            ->where('status', '!=', ShipmentStatus::Cancelled->value)
            ->sum('revenue');
        $prevRevenue = (float) (clone $shipmentQuery)->whereBetween('scheduled_start', [$previousStart, $currentStart])
            ->where('status', '!=', ShipmentStatus::Cancelled->value)
            ->sum('revenue');

        return [
            'period_days' => $days,
            'active_trucks' => [
                'value' => $activeTrucks,
                'total' => $totalTrucks,
                'trend_percent' => $totalTrucks > 0 ? round(($activeTrucks / $totalTrucks) * 100 - 75, 1) : 0.0,
            ],
            'on_time_rate' => [
                'value' => $currentOnTimePct,
                'trend_percent' => round($currentOnTimePct - $prevOnTimePct, 1),
            ],
            'total_weight_kg' => [
                'value' => round($currentWeight, 2),
                'trend_percent' => $this->trendPercent($currentWeight, $prevWeight),
            ],
            'open_alerts' => [
                'value' => $openAlerts,
                'trend_percent' => $this->trendPercent($openAlerts, $prevAlerts),
            ],
            'fuel_cost' => [
                'value' => round($currentFuel, 2),
                'trend_percent' => $this->trendPercent($currentFuel, $prevFuel),
            ],
            'revenue' => [
                'value' => round($currentRevenue, 2),
                'trend_percent' => $this->trendPercent($currentRevenue, $prevRevenue),
            ],
        ];
    }

    /**
     * @return array<int, array{status: string, count: int}>
     */
    public function getShipmentsByStatus(?string $region = null): array
    {
        return $this->cache->remember(
            FleetCache::NS_DASHBOARD,
            FleetCache::keyFromParams('shipments_by_status', ['region' => $region]),
            function () use ($region): array {
                $query = Shipment::query();
                if ($region !== null) {
                    $query->whereHas('origin', fn (Builder $q) => $q->where('region', $region));
                }

                $counts = $query
                    ->selectRaw('status, COUNT(*) as total')
                    ->groupBy('status')
                    ->pluck('total', 'status');

                return collect(ShipmentStatus::values())
                    ->map(fn (string $status) => [
                        'status' => $status,
                        'count' => (int) ($counts[$status] ?? 0),
                    ])
                    ->values()
                    ->all();
            },
        );
    }

    /**
     * @return array<int, array{date: string, day: string, delivered: int, in_transit: int, delayed: int, total: int}>
     */
    public function getWeeklyShipments(?string $region = null): array
    {
        return $this->cache->remember(
            FleetCache::NS_DASHBOARD,
            FleetCache::keyFromParams('weekly_shipments', ['region' => $region]),
            function () use ($region): array {
                $start = now()->subDays(6)->startOfDay();
                $query = Shipment::query()->where('scheduled_start', '>=', $start);
                if ($region !== null) {
                    $query->whereHas('origin', fn (Builder $q) => $q->where('region', $region));
                }

                $shipments = $query->get(['status', 'scheduled_start']);

                $days = [];
                for ($i = 6; $i >= 0; $i--) {
                    $date = now()->subDays($i);
                    $key = $date->toDateString();
                    $dayShipments = $shipments->filter(
                        fn (Shipment $s) => $s->scheduled_start?->toDateString() === $key
                    );

                    $days[] = [
                        'date' => $key,
                        'day' => $date->format('D'),
                        'delivered' => $dayShipments->where('status', ShipmentStatus::Delivered)->count(),
                        'in_transit' => $dayShipments->where('status', ShipmentStatus::InTransit)->count(),
                        'delayed' => $dayShipments->where('status', ShipmentStatus::Delayed)->count(),
                        'total' => $dayShipments->count(),
                    ];
                }

                return $days;
            },
        );
    }

    public function getRecentActivity(int $limit = 15): Collection
    {
        return Activity::with('causer')
            ->latest('created_at')
            ->limit(min(50, max(1, $limit)))
            ->get();
    }

    public function getOpenAlerts(int $limit = 15): Collection
    {
        return Alert::with(['vehicle', 'shipment'])
            ->unresolved()
            ->orderByRaw("CASE severity WHEN 'critical' THEN 1 WHEN 'warning' THEN 2 ELSE 3 END")
            ->latest('created_at')
            ->limit(min(50, max(1, $limit)))
            ->get();
    }

    public function resolveAlert(Alert $alert, User $actor): Alert
    {
        if ($alert->resolved_at === null) {
            $alert->update(['resolved_at' => now()]);

            activity('alerts')
                ->causedBy($actor)
                ->performedOn($alert)
                ->withProperties([
                    'type' => $alert->type,
                    'severity' => $alert->severity?->value ?? $alert->severity,
                ])
                ->log("Resolved alert: {$alert->message}");
            $this->cache->invalidateDashboard();
        }

        return $alert->fresh()->load(['vehicle', 'shipment']);
    }

    private function trendPercent(float $current, float $previous): float
    {
        if ($previous <= 0.0) {
            return $current > 0 ? 100.0 : 0.0;
        }

        return round((($current - $previous) / $previous) * 100, 1);
    }
}
