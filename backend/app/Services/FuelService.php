<?php

namespace App\Services;

use App\Enums\AlertSeverity;
use App\Events\AlertCreated;
use App\Models\Alert;
use App\Models\FuelLog;
use App\Support\FleetCache;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;

class FuelService
{
    public function __construct(
        private readonly FleetCache $cache,
    ) {}

    public function list(Request $request): LengthAwarePaginator
    {
        return FuelLog::query()
            ->with(['vehicle', 'driver.user'])
            ->filterQuery($request, [
                'filters' => [
                    'vehicle_id' => 'vehicle_id',
                    'driver_id' => 'driver_id',
                    'is_anomaly' => fn ($q, $v) => $q->where('is_anomaly', filter_var($v, FILTER_VALIDATE_BOOLEAN)),
                ],
                'sorts' => ['filled_at', 'cost', 'liters', 'odometer_km', 'station', 'is_anomaly'],
                'searchable' => ['station', 'vehicle.plate', 'driver.user.name'],
                'default_sort' => '-filled_at',
            ])
            ->paginate(FuelLog::resolvePerPage($request));
    }

    public function create(array $data): FuelLog
    {
        $vehicleId = (int) $data['vehicle_id'];
        $distanceKm = (int) ($data['distance_km'] ?? 0);

        if ($distanceKm <= 0) {
            $lastLog = FuelLog::where('vehicle_id', $vehicleId)->latest('filled_at')->first();
            if ($lastLog && $data['odometer_km'] > $lastLog->odometer_km) {
                $distanceKm = (int) ($data['odometer_km'] - $lastLog->odometer_km);
            }
        }

        [$isAnomaly, $reason] = $this->evaluateAnomaly($vehicleId, (float) $data['liters'], $distanceKm);

        $log = FuelLog::create([
            'vehicle_id' => $vehicleId,
            'driver_id' => $data['driver_id'] ?? null,
            'liters' => $data['liters'],
            'cost' => $data['cost'],
            'odometer_km' => $data['odometer_km'],
            'distance_km' => $distanceKm,
            'station' => $data['station'],
            'filled_at' => $data['filled_at'],
            'is_anomaly' => $isAnomaly,
            'anomaly_reason' => $reason,
        ]);

        if ($isAnomaly) {
            $alert = Alert::create([
                'type' => 'fuel_anomaly',
                'severity' => AlertSeverity::Warning->value,
                'vehicle_id' => $vehicleId,
                'message' => $reason,
            ]);
            event(new AlertCreated($alert));
        }

        return $log->load(['vehicle', 'driver.user']);
    }

    /**
     * @return array{0: bool, 1: string|null}
     */
    public function evaluateAnomaly(int $vehicleId, float $liters, int $distanceKm): array
    {
        if ($distanceKm <= 0) {
            return [false, null];
        }

        $ratePerKm = $liters / $distanceKm;
        $litersPer100Km = round($ratePerKm * 100, 1);

        $history = FuelLog::where('vehicle_id', $vehicleId)
            ->where('distance_km', '>', 0)
            ->latest('filled_at')
            ->limit(10)
            ->get(['liters', 'distance_km']);

        $avgRate = $history->isNotEmpty()
            ? $history->avg(fn (FuelLog $f) => $f->liters / max(1, $f->distance_km))
            : 0.30; // 30 L/100km fleet baseline

        $multiplier = (float) config('haulora.compliance.fuel_anomaly_multiplier', 1.30);

        if ($ratePerKm > ($avgRate * $multiplier)) {
            $baselinePer100 = round($avgRate * 100, 1);

            return [
                true,
                "Fuel burn ({$litersPer100Km} L/100km) significantly exceeds vehicle average ({$baselinePer100} L/100km).",
            ];
        }

        return [false, null];
    }

    /**
     * @return array<int, array{date: string, cost_per_km: float, liters_per_100km: float, total_cost: float}>
     */
    public function getCostPerKmTrend(): array
    {
        return $this->cache->remember(
            FleetCache::NS_FUEL,
            'cost_per_km_trend',
            function (): array {
                $logs = FuelLog::where('distance_km', '>', 0)
                    ->orderBy('filled_at')
                    ->get(['filled_at', 'cost', 'liters', 'distance_km']);

                return $logs->groupBy(fn (FuelLog $l) => $l->filled_at->toDateString())
                    ->map(function ($group, string $date): array {
                        $totalDist = max(1, (float) $group->sum('distance_km'));
                        $totalCost = (float) $group->sum('cost');
                        $totalLiters = (float) $group->sum('liters');

                        return [
                            'date' => $date,
                            'cost_per_km' => round($totalCost / $totalDist, 2),
                            'liters_per_100km' => round(($totalLiters / $totalDist) * 100, 1),
                            'total_cost' => round($totalCost, 2),
                        ];
                    })
                    ->values()
                    ->slice(-30)
                    ->values()
                    ->all();
            },
        );
    }
}
