<?php

namespace App\Services;

use App\Enums\ShipmentStatus;
use App\Models\Driver;
use App\Models\FuelLog;
use App\Models\Shipment;
use App\Models\Vehicle;
use App\Models\WorkOrder;
use App\Support\FleetCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;

class ReportService
{
    public function __construct(
        private readonly FleetCache $cache,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function getUtilization(?string $from = null, ?string $to = null, ?string $region = null): array
    {
        return $this->cache->remember(
            FleetCache::NS_REPORTS,
            FleetCache::keyFromParams('utilization', ['from' => $from, 'to' => $to, 'region' => $region]),
            function () use ($from, $to, $region): array {
                $vehicleQuery = Vehicle::query();
                if ($region !== null) {
                    $vehicleQuery->whereHas('depot', fn (Builder $q) => $q->where('region', $region));
                }

                $totalVehicles = (clone $vehicleQuery)->count();
                $activeVehicles = (clone $vehicleQuery)->active()->count();
                $utilizationPct = $totalVehicles > 0 ? round(($activeVehicles / $totalVehicles) * 100, 1) : 0.0;

                $byType = (clone $vehicleQuery)
                    ->selectRaw('type, COUNT(*) as total')
                    ->groupBy('type')
                    ->get()
                    ->map(fn ($r) => ['type' => $r->type, 'count' => (int) $r->total])
                    ->all();

                $series = $this->buildWeeklyUtilizationSeries($from, $to, $region, $totalVehicles);

                return [
                    'period' => ['from' => $from, 'to' => $to],
                    'region' => $region,
                    'total_vehicles' => $totalVehicles,
                    'active_vehicles' => $activeVehicles,
                    'utilization_percent' => $utilizationPct,
                    'by_vehicle_type' => $byType,
                    'series' => $series,
                ];
            },
        );
    }

    /**
     * Build chronological weekly fleet utilization and on-time delivery trend buckets
     * from real shipment records across the requested date window (4–12 weeks).
     *
     * @return array<int, array<string, mixed>>
     */
    private function buildWeeklyUtilizationSeries(
        ?string $from,
        ?string $to,
        ?string $region,
        int $totalVehicles,
    ): array {
        $toDate = $to ? Carbon::parse($to)->endOfDay() : now()->endOfDay();
        $fromDate = $from ? Carbon::parse($from)->startOfDay() : $toDate->copy()->subWeeks(5)->startOfWeek();

        if ($fromDate->greaterThan($toDate)) {
            $fromDate = $toDate->copy()->subWeeks(5)->startOfWeek();
        }

        $firstWeekStart = $fromDate->copy()->startOfWeek();
        $lastWeekStart = $toDate->copy()->startOfWeek();

        $weeksDiff = (int) $firstWeekStart->diffInWeeks($lastWeekStart);
        if ($weeksDiff < 3) {
            $firstWeekStart = $lastWeekStart->copy()->subWeeks(5);
        } elseif ($weeksDiff > 11) {
            $firstWeekStart = $lastWeekStart->copy()->subWeeks(11);
        }

        $buckets = [];
        $cursor = $firstWeekStart->copy();
        while ($cursor->lessThanOrEqualTo($lastWeekStart)) {
            $buckets[] = [
                'start' => $cursor->copy()->startOfWeek(),
                'end' => $cursor->copy()->endOfWeek(),
            ];
            $cursor->addWeek();
        }

        $windowStart = $buckets[0]['start'];
        $windowEnd = end($buckets)['end'];

        $shipmentQuery = Shipment::query()
            ->select(['id', 'vehicle_id', 'status', 'scheduled_start', 'scheduled_end', 'actual_start', 'actual_end'])
            ->where('status', '!=', ShipmentStatus::Cancelled->value)
            ->where(function (Builder $q) use ($windowStart, $windowEnd): void {
                $q->whereBetween('scheduled_start', [$windowStart, $windowEnd])
                    ->orWhere(function (Builder $overlap) use ($windowStart, $windowEnd): void {
                        $overlap->where('scheduled_start', '<=', $windowEnd)
                            ->where('scheduled_end', '>=', $windowStart);
                    });
            });

        if ($region !== null) {
            $shipmentQuery->whereHas('origin', fn (Builder $q) => $q->where('region', $region));
        }

        $shipments = $shipmentQuery->get();

        $series = [];
        foreach ($buckets as $bucket) {
            /** @var Carbon $weekStart */
            $weekStart = $bucket['start'];
            /** @var Carbon $weekEnd */
            $weekEnd = $bucket['end'];

            $weekShipments = $shipments->filter(function (Shipment $s) use ($weekStart, $weekEnd): bool {
                $start = $s->scheduled_start ?? $s->actual_start;
                if (! $start) {
                    return false;
                }
                $end = $s->scheduled_end ?? $s->actual_end ?? $start;

                return $start->lessThanOrEqualTo($weekEnd) && $end->greaterThanOrEqualTo($weekStart);
            });

            $utilizedVehicles = $weekShipments->pluck('vehicle_id')->filter()->unique()->count();
            $weekUtilPct = $totalVehicles > 0
                ? round(min(100.0, ($utilizedVehicles / $totalVehicles) * 100), 1)
                : 0.0;

            $delivered = $weekShipments->where('status', ShipmentStatus::Delivered)->count();
            $delayed = $weekShipments->where('status', ShipmentStatus::Delayed)->count();
            $evaluated = $delivered + $delayed;
            $weekOnTimePct = $evaluated > 0
                ? round(($delivered / $evaluated) * 100, 1)
                : 100.0;

            $series[] = [
                'period' => $weekStart->format('M j'),
                'week_start' => $weekStart->toDateString(),
                'week_end' => $weekEnd->toDateString(),
                'active_vehicles' => $utilizedVehicles,
                'shipments_count' => $weekShipments->count(),
                'utilization_percent' => $weekUtilPct,
                'on_time_percent' => $weekOnTimePct,
            ];
        }

        return $series;
    }

    /**
     * @return array<string, mixed>
     */
    public function getOnTimeRate(?string $from = null, ?string $to = null, ?string $region = null): array
    {
        return $this->cache->remember(
            FleetCache::NS_REPORTS,
            FleetCache::keyFromParams('on_time_rate', ['from' => $from, 'to' => $to, 'region' => $region]),
            function () use ($from, $to, $region): array {
                $query = Shipment::query();
                if ($region !== null) {
                    $query->whereHas('origin', fn (Builder $q) => $q->where('region', $region));
                }
                if ($from) {
                    $query->where('scheduled_start', '>=', $from);
                }
                if ($to) {
                    $query->where('scheduled_start', '<=', $to);
                }

                $delivered = (clone $query)->where('status', ShipmentStatus::Delivered->value)->count();
                $delayed = (clone $query)->where('status', ShipmentStatus::Delayed->value)->count();
                $totalEvaluated = $delivered + $delayed;

                return [
                    'period' => ['from' => $from, 'to' => $to],
                    'region' => $region,
                    'delivered' => $delivered,
                    'delayed' => $delayed,
                    'on_time_percent' => $totalEvaluated > 0 ? round(($delivered / $totalEvaluated) * 100, 1) : 100.0,
                    'sla_target_percent' => 95.0,
                ];
            },
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function getCostBreakdown(?string $from = null, ?string $to = null, ?string $region = null): array
    {
        return $this->cache->remember(
            FleetCache::NS_REPORTS,
            FleetCache::keyFromParams('cost_breakdown', ['from' => $from, 'to' => $to, 'region' => $region]),
            function () use ($from, $to, $region): array {
                $fuelQuery = FuelLog::query();
                $maintQuery = WorkOrder::query();
                $shipQuery = Shipment::query()->where('status', '!=', ShipmentStatus::Cancelled->value);

                if ($region !== null) {
                    $fuelQuery->whereHas('vehicle.depot', fn (Builder $q) => $q->where('region', $region));
                    $maintQuery->whereHas('vehicle.depot', fn (Builder $q) => $q->where('region', $region));
                    $shipQuery->whereHas('origin', fn (Builder $q) => $q->where('region', $region));
                }

                if ($from) {
                    $fuelQuery->where('filled_at', '>=', $from);
                    $maintQuery->where('opened_at', '>=', $from);
                    $shipQuery->where('scheduled_start', '>=', $from);
                }
                if ($to) {
                    $fuelQuery->where('filled_at', '<=', $to);
                    $maintQuery->where('opened_at', '<=', $to);
                    $shipQuery->where('scheduled_start', '<=', $to);
                }

                $fuelCost = round((float) $fuelQuery->sum('cost'), 2);
                $maintenanceCost = round((float) $maintQuery->sum('cost'), 2);
                $revenue = round((float) $shipQuery->sum('revenue'), 2);
                $estimatedDriverLabor = round($revenue * 0.28, 2);
                $estimatedTollsInsurance = round($revenue * 0.11, 2);
                $totalCost = round($fuelCost + $maintenanceCost + $estimatedDriverLabor + $estimatedTollsInsurance, 2);

                return [
                    'period' => ['from' => $from, 'to' => $to],
                    'region' => $region,
                    'revenue' => $revenue,
                    'total_cost' => $totalCost,
                    'gross_margin_percent' => $revenue > 0 ? round((($revenue - $totalCost) / $revenue) * 100, 1) : 0.0,
                    'categories' => [
                        ['category' => 'Fuel', 'amount' => $fuelCost],
                        ['category' => 'Maintenance', 'amount' => $maintenanceCost],
                        ['category' => 'Driver Labor', 'amount' => $estimatedDriverLabor],
                        ['category' => 'Tolls & Insurance', 'amount' => $estimatedTollsInsurance],
                    ],
                ];
            },
        );
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getDriverRanking(int $limit = 20, ?string $region = null): array
    {
        return $this->cache->remember(
            FleetCache::NS_REPORTS,
            FleetCache::keyFromParams('driver_ranking', ['limit' => $limit, 'region' => $region]),
            function () use ($limit, $region): array {
                $query = DriverService::applyPerformanceAggregates(
                    Driver::query()->with(['user', 'depot'])
                );

                if ($region !== null) {
                    $query->whereHas('depot', fn (Builder $q) => $q->where('region', $region));
                }

                return $query
                    ->orderByDesc('performance_score')
                    ->limit($limit)
                    ->get()
                    ->values()
                    ->map(function (Driver $d, int $idx): array {
                        $delivered = (int) ($d->delivered_shipments_count ?? 0);
                        $delayed = (int) ($d->delayed_shipments_count ?? 0);
                        $evaluated = $delivered + $delayed;

                        return [
                            'rank' => $idx + 1,
                            'driver_id' => $d->id,
                            'public_id' => $d->public_id,
                            'name' => $d->user?->name,
                            'depot' => $d->depot?->name,
                            'region' => $d->depot?->region ?? 'US',
                            'performance_score' => $d->performance_score,
                            'on_time_rate' => $evaluated > 0 ? round(($delivered / $evaluated) * 100, 1) : 100.0,
                            'total_km' => round((float) ($d->total_distance_km ?? 0), 1),
                            'hours_this_week' => $d->hours_this_week,
                            'shipments_count' => $d->shipments_count,
                            'violations_count' => $d->violations_count,
                        ];
                    })
                    ->all();
            },
        );
    }

    /**
     * @return array{title: string, headings: array<int, string>, rows: array<int, array<int, scalar|null>>}
     */
    public function buildTabularExport(
        string $type,
        ?string $from = null,
        ?string $to = null,
        ?string $region = null,
    ): array {
        return match ($type) {
            'utilization' => [
                'title' => 'Fleet Utilization Report',
                'headings' => ['Vehicle Type', 'Count'],
                'rows' => array_map(
                    fn ($r) => [$r['type'], $r['count']],
                    $this->getUtilization($from, $to, $region)['by_vehicle_type']
                ),
            ],
            'on-time-rate' => (function () use ($from, $to, $region): array {
                $data = $this->getOnTimeRate($from, $to, $region);

                return [
                    'title' => 'On-Time Delivery Rate Report',
                    'headings' => ['Delivered', 'Delayed', 'On-Time %', 'SLA Target %'],
                    'rows' => [[$data['delivered'], $data['delayed'], $data['on_time_percent'], $data['sla_target_percent']]],
                ];
            })(),
            'cost-breakdown' => [
                'title' => 'Operating Cost Breakdown Report',
                'headings' => ['Cost Category', 'Amount (USD)'],
                'rows' => array_map(
                    fn ($r) => [$r['category'], $r['amount']],
                    $this->getCostBreakdown($from, $to, $region)['categories']
                ),
            ],
            default => [
                'title' => 'Driver Performance Ranking Report',
                'headings' => ['Rank', 'Driver', 'Depot', 'Score', 'On-Time %', 'Total km', 'Hours/Week', 'Shipments', 'Violations'],
                'rows' => array_map(
                    fn ($r) => [$r['rank'], $r['name'], $r['depot'], $r['performance_score'], $r['on_time_rate'], $r['total_km'], $r['hours_this_week'], $r['shipments_count'], $r['violations_count']],
                    $this->getDriverRanking(50, $region)
                ),
            ],
        };
    }
}
