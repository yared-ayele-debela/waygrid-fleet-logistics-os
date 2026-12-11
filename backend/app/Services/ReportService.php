<?php

namespace App\Services;

use App\Enums\ShipmentStatus;
use App\Models\Driver;
use App\Models\FuelLog;
use App\Models\Shipment;
use App\Models\Vehicle;
use App\Models\WorkOrder;
use Illuminate\Database\Eloquent\Builder;

class ReportService
{
    /**
     * @return array<string, mixed>
     */
    public function getUtilization(?string $from = null, ?string $to = null, ?string $region = null): array
    {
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

        return [
            'period' => ['from' => $from, 'to' => $to],
            'region' => $region,
            'total_vehicles' => $totalVehicles,
            'active_vehicles' => $activeVehicles,
            'utilization_percent' => $utilizationPct,
            'by_vehicle_type' => $byType,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function getOnTimeRate(?string $from = null, ?string $to = null, ?string $region = null): array
    {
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
    }

    /**
     * @return array<string, mixed>
     */
    public function getCostBreakdown(?string $from = null, ?string $to = null, ?string $region = null): array
    {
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
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getDriverRanking(int $limit = 20, ?string $region = null): array
    {
        $query = Driver::with(['user', 'depot'])
            ->withCount('shipments')
            ->withCount('violations');

        if ($region !== null) {
            $query->whereHas('depot', fn (Builder $q) => $q->where('region', $region));
        }

        return $query
            ->orderByDesc('performance_score')
            ->limit($limit)
            ->get()
            ->values()
            ->map(fn (Driver $d, int $idx) => [
                'rank' => $idx + 1,
                'driver_id' => $d->id,
                'public_id' => $d->public_id,
                'name' => $d->user?->name,
                'depot' => $d->depot?->name,
                'performance_score' => $d->performance_score,
                'hours_this_week' => $d->hours_this_week,
                'shipments_count' => $d->shipments_count,
                'violations_count' => $d->violations_count,
            ])
            ->all();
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
                'headings' => ['Rank', 'Driver', 'Depot', 'Score', 'Hours/Week', 'Shipments', 'Violations'],
                'rows' => array_map(
                    fn ($r) => [$r['rank'], $r['name'], $r['depot'], $r['performance_score'], $r['hours_this_week'], $r['shipments_count'], $r['violations_count']],
                    $this->getDriverRanking(50, $region)
                ),
            ],
        };
    }
}
