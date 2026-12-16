<?php

namespace App\Services;

use App\Models\Vehicle;
use App\Models\VehicleDocument;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;

class VehicleService
{
    public function list(Request $request): LengthAwarePaginator
    {
        return Vehicle::query()
            ->with(['depot', 'currentDriver.user', 'latestPosition', 'maintenanceSchedules'])
            ->filterQuery($request, [
                'filters' => [
                    'status' => 'status',
                    'type' => 'type',
                    'depot_id' => 'depot_id',
                    'fuel_type' => 'fuel_type',
                    'region' => fn ($q, $val) => $q->whereHas('depot', fn ($dq) => $dq->where('region', $val)),
                ],
                'sorts' => ['plate', 'make', 'model', 'capacity_kg', 'odometer_km', 'status', 'year', 'created_at'],
                'searchable' => ['plate', 'make', 'model', 'vin', 'depot.name', 'currentDriver.user.name'],
                'default_sort' => 'plate',
            ])
            ->paginate(Vehicle::resolvePerPage($request));
    }

    public function create(array $data): Vehicle
    {
        $vehicle = Vehicle::create($data);

        return $vehicle->load(['depot', 'currentDriver.user', 'latestPosition', 'maintenanceSchedules']);
    }

    public function update(Vehicle $vehicle, array $data): Vehicle
    {
        $vehicle->update($data);

        return $vehicle->fresh()->load(['depot', 'currentDriver.user', 'latestPosition', 'maintenanceSchedules']);
    }

    public function delete(Vehicle $vehicle): void
    {
        $vehicle->delete();
    }

    public function storeDocument(Vehicle $vehicle, array $data, ?UploadedFile $file = null): VehicleDocument
    {
        $path = $file
            ? $file->store("documents/vehicles/{$vehicle->public_id}", 'public')
            : (string) $data['file_path'];

        return $vehicle->documents()->create([
            'type' => $data['type'],
            'name' => $data['name'] ?? $data['type'],
            'file_path' => $path,
            'expires_at' => $data['expires_at'],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function getTelemetry(Vehicle $vehicle): array
    {
        $vehicle->loadMissing('latestPosition');

        $positions = $vehicle->gpsPositions()
            ->latest('recorded_at')
            ->limit(24)
            ->get()
            ->reverse()
            ->values();

        $latest = $vehicle->latestPosition ?? $positions->last();

        return [
            'vehicle_id' => $vehicle->id,
            'public_id' => $vehicle->public_id,
            'plate' => $vehicle->plate,
            'status' => $vehicle->status?->value ?? $vehicle->status,
            'odometer_km' => $vehicle->odometer_km,
            'latest_position' => $latest ? [
                'lat' => $latest->lat,
                'lng' => $latest->lng,
                'speed' => $latest->speed,
                'heading' => $latest->heading,
                'fuel_level_pct' => $latest->fuel_level_pct,
                'engine_temp_c' => $latest->engine_temp_c,
                'battery_volts' => $latest->battery_volts,
                'tire_pressure_psi' => $latest->tire_pressure_psi,
                'recorded_at' => $latest->recorded_at?->toIso8601String(),
            ] : null,
            'history' => $positions->map(fn ($pos) => [
                'lat' => $pos->lat,
                'lng' => $pos->lng,
                'speed' => $pos->speed,
                'heading' => $pos->heading,
                'fuel_level_pct' => $pos->fuel_level_pct,
                'engine_temp_c' => $pos->engine_temp_c,
                'battery_volts' => $pos->battery_volts,
                'tire_pressure_psi' => $pos->tire_pressure_psi,
                'recorded_at' => $pos->recorded_at?->toIso8601String(),
            ])->all(),
        ];
    }
}
