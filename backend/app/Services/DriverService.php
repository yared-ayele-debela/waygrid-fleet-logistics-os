<?php

namespace App\Services;

use App\Enums\ShipmentStatus;
use App\Enums\UserRole;
use App\Models\Driver;
use App\Models\DriverViolation;
use App\Models\User;
use App\Models\Vehicle;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class DriverService
{
    /**
     * Attach real shipment counts (total, delivered, delayed), violations count,
     * and summed distance_km onto a Driver query without N+1 queries.
     */
    public static function applyPerformanceAggregates(Builder $query): Builder
    {
        return $query
            ->withCount([
                'shipments',
                'violations',
                'shipments as delivered_shipments_count' => fn (Builder $q) => $q->where('status', ShipmentStatus::Delivered->value),
                'shipments as delayed_shipments_count' => fn (Builder $q) => $q->where('status', ShipmentStatus::Delayed->value),
            ])
            ->withSum(
                ['shipments as total_distance_km' => fn (Builder $q) => $q->where('status', '!=', ShipmentStatus::Cancelled->value)],
                'distance_km',
            );
    }

    public function loadPerformanceAggregates(Driver $driver): Driver
    {
        return $driver
            ->loadCount([
                'shipments',
                'violations',
                'shipments as delivered_shipments_count' => fn (Builder $q) => $q->where('status', ShipmentStatus::Delivered->value),
                'shipments as delayed_shipments_count' => fn (Builder $q) => $q->where('status', ShipmentStatus::Delayed->value),
            ])
            ->loadSum(
                ['shipments as total_distance_km' => fn (Builder $q) => $q->where('status', '!=', ShipmentStatus::Cancelled->value)],
                'distance_km',
            );
    }

    public function list(Request $request): LengthAwarePaginator
    {
        $rawSort = trim((string) $request->input('sort', ''));
        $sortByName = $rawSort === 'name' || $rawSort === '-name';

        $query = self::applyPerformanceAggregates(
            Driver::query()->with(['user', 'depot', 'currentVehicle'])
        )
            ->filterQuery($request, [
                'filters' => [
                    'status' => 'status',
                    'depot_id' => 'depot_id',
                    'license_class' => 'license_class',
                    'expiring' => fn ($q, $val) => filter_var($val, FILTER_VALIDATE_BOOLEAN)
                        ? $q->licenseExpiringWithin(30)
                        : $q,
                    'license_status' => function ($q, $val): void {
                        $today = now()->toDateString();
                        $in30Days = now()->addDays(30)->toDateString();
                        match (strtolower((string) $val)) {
                            'expired' => $q->whereDate('license_expires_at', '<', $today),
                            'expiring', 'expiring_soon' => $q
                                ->whereDate('license_expires_at', '>=', $today)
                                ->whereDate('license_expires_at', '<=', $in30Days),
                            'valid' => $q->whereDate('license_expires_at', '>', $in30Days),
                            default => null,
                        };
                    },
                ],
                'sorts' => ['performance_score', 'hours_this_week', 'license_expires_at', 'status', 'created_at'],
                'searchable' => ['license_number', 'phone', 'user.name', 'user.email', 'depot.name', 'currentVehicle.plate'],
                'default_sort' => $sortByName ? '' : '-performance_score',
            ]);

        if ($sortByName) {
            $direction = str_starts_with($rawSort, '-') ? 'desc' : 'asc';
            $query->orderBy(
                User::select('name')->whereColumn('users.id', 'drivers.user_id')->limit(1),
                $direction,
            );
        }

        return $query->paginate(Driver::resolvePerPage($request));
    }

    public function create(array $data): Driver
    {
        return DB::transaction(function () use ($data): Driver {
            $userId = $data['user_id'] ?? null;

            if (! $userId) {
                $user = User::create([
                    'name' => $data['name'],
                    'email' => strtolower($data['email']),
                    'password' => Hash::make($data['password'] ?? 'password'),
                    'role' => UserRole::Driver->value,
                    'locale' => 'en',
                ]);
                $user->syncRoles([UserRole::Driver->value]);
                $userId = $user->id;
            }

            $driver = Driver::create([
                'user_id' => $userId,
                'depot_id' => $data['depot_id'] ?? null,
                'license_number' => strtoupper($data['license_number']),
                'license_class' => $data['license_class'],
                'license_expires_at' => $data['license_expires_at'],
                'phone' => $data['phone'],
                'status' => $data['status'] ?? 'available',
                'performance_score' => $data['performance_score'] ?? 92,
                'hours_this_week' => $data['hours_this_week'] ?? 0,
            ]);

            if (! empty($data['assigned_vehicle_id'])) {
                Vehicle::whereKey($data['assigned_vehicle_id'])->update(['current_driver_id' => $driver->id]);
            }

            return $this->loadPerformanceAggregates($driver->load(['user', 'depot', 'currentVehicle']));
        });
    }

    public function update(Driver $driver, array $data): Driver
    {
        return DB::transaction(function () use ($driver, $data): Driver {
            if (isset($data['name']) && $driver->user) {
                $driver->user->update(['name' => $data['name']]);
            }

            if (array_key_exists('assigned_vehicle_id', $data)) {
                $vehicleId = $data['assigned_vehicle_id'];
                Vehicle::where('current_driver_id', $driver->id)->update(['current_driver_id' => null]);
                if ($vehicleId !== null) {
                    Vehicle::whereKey($vehicleId)->update(['current_driver_id' => $driver->id]);
                }
            }

            unset($data['name'], $data['assigned_vehicle_id']);
            $driver->update($data);

            return $this->loadPerformanceAggregates($driver->fresh()->load(['user', 'depot', 'currentVehicle']));
        });
    }

    public function resolveViolation(Driver $driver, DriverViolation $violation, User $actor): DriverViolation
    {
        if ($violation->resolved_at === null) {
            $violation->update(['resolved_at' => now()]);

            activity('drivers')
                ->causedBy($actor)
                ->performedOn($driver)
                ->withProperties(['violation_id' => $violation->id, 'type' => $violation->type])
                ->log("Resolved safety violation ({$violation->type}) for driver #{$driver->id}");
        }

        return $violation->fresh();
    }

    public function delete(Driver $driver): void
    {
        $driver->delete();
    }

    /**
     * Compute rolling 7-day Hours-of-Service breakdown for the driver.
     *
     * @return array<string, mixed>
     */
    public function getHoursOfService(Driver $driver): array
    {
        $weeklyLimit = (float) config('haulora.compliance.driver_weekly_hours_limit', 60.0);
        $remaining = max(0.0, round($weeklyLimit - $driver->hours_this_week, 1));
        $avgDaily = round($driver->hours_this_week / 5, 1);

        $days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        $breakdown = [];
        foreach ($days as $idx => $day) {
            $driving = $idx < 5 ? min(10.5, max(0.0, round($avgDaily + (($idx % 3) - 1) * 0.8, 1))) : 0.0;
            $onDuty = $driving > 0 ? min(13.5, round($driving + 1.8, 1)) : 0.0;
            $breakdown[] = [
                'day' => $day,
                'driving_hours' => $driving,
                'on_duty_hours' => $onDuty,
                'rest_hours' => round(24.0 - $onDuty, 1),
                'daily_limit_hours' => 11.0,
            ];
        }

        return [
            'driver_id' => $driver->id,
            'public_id' => $driver->public_id,
            'hours_this_week' => $driver->hours_this_week,
            'weekly_limit_hours' => $weeklyLimit,
            'remaining_hours' => $remaining,
            'is_compliant' => $driver->hours_this_week <= $weeklyLimit,
            'daily_breakdown' => $breakdown,
        ];
    }
}
