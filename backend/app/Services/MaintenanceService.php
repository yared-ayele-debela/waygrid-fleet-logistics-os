<?php

namespace App\Services;

use App\Enums\WorkOrderStatus;
use App\Models\MaintenanceSchedule;
use App\Models\Vehicle;
use App\Models\WorkOrder;
use App\Support\FleetCache;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class MaintenanceService
{
    public function __construct(
        private readonly FleetCache $cache,
    ) {}

    public function listWorkOrders(Request $request): LengthAwarePaginator
    {
        return WorkOrder::query()
            ->with('vehicle')
            ->filterQuery($request, [
                'filters' => [
                    'status' => 'status',
                    'vehicle_id' => 'vehicle_id',
                    'priority' => 'priority',
                    'category' => 'category',
                ],
                'sorts' => ['opened_at', 'scheduled_at', 'cost', 'status', 'priority'],
                'searchable' => ['code', 'title', 'vendor', 'mechanic', 'vehicle.plate'],
                'default_sort' => '-opened_at',
            ])
            ->paginate(WorkOrder::resolvePerPage($request));
    }

    public function createWorkOrder(array $data): WorkOrder
    {
        $status = $data['status'] ?? WorkOrderStatus::Open->value;

        $order = WorkOrder::create([
            'code' => 'WO-'.now()->format('Y').'-'.random_int(1000, 9999),
            'vehicle_id' => $data['vehicle_id'],
            'title' => $data['title'],
            'category' => $data['category'] ?? 'Preventive',
            'priority' => $data['priority'] ?? 'medium',
            'status' => $status,
            'cost' => $data['cost'] ?? 0,
            'vendor' => $data['vendor'] ?? null,
            'mechanic' => $data['mechanic'] ?? null,
            'notes' => $data['notes'] ?? null,
            'opened_at' => now(),
            'scheduled_at' => $data['scheduled_at'] ?? now()->addDays(2),
            'closed_at' => $status === WorkOrderStatus::Done->value ? now() : null,
        ]);

        return $order->load('vehicle');
    }

    public function updateWorkOrder(WorkOrder $order, array $data): WorkOrder
    {
        if (isset($data['status']) && $data['status'] === WorkOrderStatus::Done->value && ! $order->closed_at) {
            $data['closed_at'] = now();
        }

        $order->update($data);

        return $order->fresh()->load('vehicle');
    }

    public function createSchedule(array $data): MaintenanceSchedule
    {
        $vehicle = Vehicle::findOrFail($data['vehicle_id']);
        $lastDoneAt = isset($data['last_done_at']) ? Carbon::parse($data['last_done_at']) : now();
        $lastOdo = (int) ($data['last_done_odometer_km'] ?? $vehicle->odometer_km);

        $schedule = MaintenanceSchedule::create([
            'vehicle_id' => $vehicle->id,
            'type' => $data['type'],
            'interval_km' => $data['interval_km'],
            'interval_days' => $data['interval_days'],
            'last_done_at' => $lastDoneAt,
            'last_done_odometer_km' => $lastOdo,
            'next_due_at' => $data['next_due_at'] ?? (clone $lastDoneAt)->addDays((int) $data['interval_days']),
            'next_due_km' => $data['next_due_km'] ?? ($lastOdo + (int) $data['interval_km']),
        ]);

        return $schedule->load('vehicle');
    }

    /**
     * Calendar events combining scheduled work orders and upcoming maintenance schedules.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getCalendar(?string $from = null, ?string $to = null): array
    {
        $fromDate = $from ? Carbon::parse($from)->startOfDay() : now()->startOfMonth()->startOfDay();
        $toDate = $to ? Carbon::parse($to)->endOfDay() : now()->endOfMonth()->endOfDay();

        return $this->cache->remember(
            FleetCache::NS_MAINTENANCE,
            FleetCache::keyFromParams('calendar', [
                'from' => $fromDate->toDateString(),
                'to' => $toDate->toDateString(),
            ]),
            function () use ($fromDate, $toDate): array {
                $orders = WorkOrder::with('vehicle')
                    ->whereBetween('scheduled_at', [$fromDate, $toDate])
                    ->orderBy('scheduled_at')
                    ->get()
                    ->map(fn (WorkOrder $wo) => [
                        'id' => $wo->public_id,
                        'source' => 'work_order',
                        'title' => $wo->title,
                        'code' => $wo->code,
                        'vehicle_plate' => $wo->vehicle?->plate,
                        'status' => $wo->status?->value ?? $wo->status,
                        'date' => $wo->scheduled_at?->toDateString(),
                    ]);

                $schedules = MaintenanceSchedule::with('vehicle')
                    ->whereBetween('next_due_at', [$fromDate, $toDate])
                    ->orderBy('next_due_at')
                    ->get()
                    ->map(fn (MaintenanceSchedule $ms) => [
                        'id' => $ms->public_id,
                        'source' => 'schedule',
                        'title' => $ms->type,
                        'code' => null,
                        'vehicle_plate' => $ms->vehicle?->plate,
                        'status' => 'scheduled',
                        'date' => $ms->next_due_at?->toDateString(),
                    ]);

                return $orders->concat($schedules)->sortBy('date')->values()->all();
            },
        );
    }

    public function getReminders(): Collection
    {
        return $this->cache->remember(
            FleetCache::NS_MAINTENANCE,
            'reminders',
            fn (): Collection => MaintenanceSchedule::with('vehicle')
                ->get()
                ->filter(function (MaintenanceSchedule $s): bool {
                    $kmDue = $s->vehicle && ($s->next_due_km - $s->vehicle->odometer_km) <= 3000;
                    $dateDue = $s->next_due_at && $s->next_due_at->lessThanOrEqualTo(now()->addDays(14));

                    return $kmDue || $dateDue;
                })
                ->sortBy('next_due_at')
                ->values(),
        );
    }

    /**
     * @return array<int, array{vehicle_id: int, plate: string, work_orders_count: int, total_cost: float}>
     */
    public function getCostPerVehicle(): array
    {
        return $this->cache->remember(
            FleetCache::NS_MAINTENANCE,
            'cost_per_vehicle',
            fn (): array => WorkOrder::query()
                ->join('vehicles', 'vehicles.id', '=', 'work_orders.vehicle_id')
                ->selectRaw('work_orders.vehicle_id, vehicles.plate, COUNT(work_orders.id) as work_orders_count, SUM(work_orders.cost) as total_cost')
                ->groupBy('work_orders.vehicle_id', 'vehicles.plate')
                ->orderByDesc('total_cost')
                ->limit(15)
                ->get()
                ->map(fn ($row) => [
                    'vehicle_id' => (int) $row->vehicle_id,
                    'plate' => (string) $row->plate,
                    'work_orders_count' => (int) $row->work_orders_count,
                    'total_cost' => round((float) $row->total_cost, 2),
                ])
                ->all(),
        );
    }
}
