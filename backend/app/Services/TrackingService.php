<?php

namespace App\Services;

use App\Enums\ShipmentStatus;
use App\Events\VehiclePositionUpdated;
use App\Jobs\StoreGpsPositionsBatchJob;
use App\Models\Shipment;
use App\Models\Vehicle;
use App\Models\VehicleLatestPosition;
use App\Support\FleetCache;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class TrackingService
{
    public function __construct(
        private readonly FleetCache $cache,
    ) {}

    /**
     * List all vehicles with their latest GPS position, speed, status, and ETA.
     * Cached briefly in Redis to absorb concurrent live-map polls and Reverb broadcast fan-outs.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getLiveVehicles(): array
    {
        return $this->cache->remember(
            FleetCache::NS_TRACKING_LIVE,
            'vehicles',
            fn (): array => $this->computeLiveVehicles(),
        );
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function computeLiveVehicles(): array
    {
        $vehicles = Vehicle::with([
            'latestPosition',
            'depot',
            'currentDriver.user',
            'shipments' => fn ($q) => $q
                ->with(['origin', 'destination'])
                ->whereIn('status', [
                    ShipmentStatus::InTransit->value,
                    ShipmentStatus::Delayed->value,
                    ShipmentStatus::Loading->value,
                ])
                ->latest('scheduled_start'),
        ])->get();

        return $vehicles->map(function (Vehicle $vehicle): array {
            $pos = $vehicle->latestPosition;
            /** @var Shipment|null $activeShipment */
            $activeShipment = $vehicle->shipments->first();

            $etaIso = $activeShipment?->scheduled_end?->toIso8601String();
            if ($pos && $activeShipment?->destination && $pos->speed > 5) {
                $remainingKm = $this->haversineKm(
                    $pos->lat,
                    $pos->lng,
                    $activeShipment->destination->lat,
                    $activeShipment->destination->lng,
                );
                $etaMinutes = (int) round(($remainingKm / max(30, $pos->speed)) * 60);
                $etaIso = now()->addMinutes($etaMinutes)->toIso8601String();
            }

            return [
                'vehicle_id' => $vehicle->id,
                'public_id' => $vehicle->public_id,
                'plate' => $vehicle->plate,
                'model' => "{$vehicle->make} {$vehicle->model}",
                'status' => $vehicle->status?->value ?? $vehicle->status,
                'fuel_type' => $vehicle->fuel_type?->value ?? $vehicle->fuel_type,
                'region' => $vehicle->depot?->region,
                'driver_name' => $vehicle->currentDriver?->user?->name,
                'lat' => $pos?->lat ?? $vehicle->depot?->lat,
                'lng' => $pos?->lng ?? $vehicle->depot?->lng,
                'speed' => $pos?->speed ?? 0.0,
                'heading' => $pos?->heading ?? 0.0,
                'fuel_level_pct' => $pos?->fuel_level_pct,
                'engine_temp_c' => $pos?->engine_temp_c,
                'battery_volts' => $pos?->battery_volts,
                'tire_pressure_psi' => $pos?->tire_pressure_psi,
                'recorded_at' => $pos?->recorded_at?->toIso8601String(),
                'eta' => $etaIso,
                'active_shipment' => $activeShipment ? [
                    'id' => $activeShipment->id,
                    'public_id' => $activeShipment->public_id,
                    'reference' => $activeShipment->reference,
                    'status' => $activeShipment->status?->value ?? $activeShipment->status,
                    'progress_percent' => $activeShipment->progress_percent,
                    'origin' => [
                        'city' => $activeShipment->origin?->city,
                        'lat' => $activeShipment->origin?->lat,
                        'lng' => $activeShipment->origin?->lng,
                    ],
                    'destination' => [
                        'city' => $activeShipment->destination?->city,
                        'lat' => $activeShipment->destination?->lat,
                        'lng' => $activeShipment->destination?->lng,
                    ],
                ] : null,
            ];
        })->values()->all();
    }

    public function getVehicleHistory(Vehicle $vehicle, ?string $from = null, ?string $to = null): Collection
    {
        return $vehicle->gpsPositions()
            ->betweenDates($from, $to)
            ->orderBy('recorded_at')
            ->get();
    }

    /**
     * Ingest one or many GPS pings:
     * 1) Upsert latest position per vehicle into vehicle_latest_positions immediately for the live map.
     * 2) Queue batch historical insert into gps_positions via StoreGpsPositionsBatchJob (database queue).
     * 3) Update active shipment progress_percent and broadcast VehiclePositionUpdated.
     *
     * @param  array<int, array<string, mixed>>  $items
     * @return array{
     *     ingested_count: int,
     *     position: VehicleLatestPosition|null,
     *     shipment_progress_percent: int|null
     * }
     */
    public function ingestPositions(array $items): array
    {
        $nowStr = now()->toDateTimeString();
        $batchRows = [];
        $latestByVehicle = [];

        foreach ($items as $item) {
            $vehicleId = (int) $item['vehicle_id'];
            $recordedAt = isset($item['recorded_at'])
                ? Carbon::parse($item['recorded_at'])->toDateTimeString()
                : $nowStr;

            $row = [
                'vehicle_id' => $vehicleId,
                'lat' => (float) $item['lat'],
                'lng' => (float) $item['lng'],
                'speed' => (float) $item['speed'],
                'heading' => (float) ($item['heading'] ?? 0),
                'fuel_level_pct' => array_key_exists('fuel_level_pct', $item) && $item['fuel_level_pct'] !== null
                    ? (float) $item['fuel_level_pct']
                    : null,
                'engine_temp_c' => array_key_exists('engine_temp_c', $item) && $item['engine_temp_c'] !== null
                    ? (float) $item['engine_temp_c']
                    : null,
                'battery_volts' => array_key_exists('battery_volts', $item) && $item['battery_volts'] !== null
                    ? (float) $item['battery_volts']
                    : null,
                'tire_pressure_psi' => array_key_exists('tire_pressure_psi', $item) && $item['tire_pressure_psi'] !== null
                    ? (float) $item['tire_pressure_psi']
                    : null,
                'recorded_at' => $recordedAt,
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];

            $batchRows[] = $row;

            if (! isset($latestByVehicle[$vehicleId]) || $recordedAt >= $latestByVehicle[$vehicleId]['recorded_at']) {
                $latestByVehicle[$vehicleId] = $row;
            }
        }

        // 1. Upsert into vehicle_latest_positions for durable live map state
        if ($latestByVehicle !== []) {
            VehicleLatestPosition::upsert(
                array_values($latestByVehicle),
                ['vehicle_id'],
                [
                    'lat',
                    'lng',
                    'speed',
                    'heading',
                    'fuel_level_pct',
                    'engine_temp_c',
                    'battery_volts',
                    'tire_pressure_psi',
                    'recorded_at',
                    'updated_at',
                ],
            );
        }

        // 2. Dispatch queued batch insert into historical gps_positions table
        StoreGpsPositionsBatchJob::dispatch($batchRows);

        // 3. Recompute active shipment progress & broadcast realtime updates
        $lastPosition = null;
        $lastProgress = null;

        $vehicles = Vehicle::whereIn('id', array_keys($latestByVehicle))->get()->keyBy('id');
        $latestModels = VehicleLatestPosition::whereIn('vehicle_id', array_keys($latestByVehicle))->get()->keyBy('vehicle_id');

        foreach ($latestModels as $vehicleId => $latestPos) {
            $vehicle = $vehicles->get($vehicleId);
            if (! $vehicle) {
                continue;
            }

            $progressPercent = $this->updateActiveShipmentProgress($vehicle, $latestPos);
            $this->cache->forgetPublicTrackingForVehicle((int) $vehicleId);
            event(new VehiclePositionUpdated($vehicle, $latestPos, $progressPercent));

            $lastPosition = $latestPos;
            $lastProgress = $progressPercent;
        }

        if ($latestByVehicle !== []) {
            $this->cache->invalidateTracking();
        }

        return [
            'ingested_count' => count($batchRows),
            'position' => $lastPosition,
            'shipment_progress_percent' => $lastProgress,
        ];
    }

    private function updateActiveShipmentProgress(Vehicle $vehicle, VehicleLatestPosition $position): ?int
    {
        $activeShipment = Shipment::with(['origin', 'destination'])
            ->where('vehicle_id', $vehicle->id)
            ->whereIn('status', [ShipmentStatus::InTransit->value, ShipmentStatus::Delayed->value])
            ->latest('scheduled_start')
            ->first();

        if (! $activeShipment || ! $activeShipment->origin || ! $activeShipment->destination) {
            return null;
        }

        $totalDist = $this->haversineKm(
            $activeShipment->origin->lat,
            $activeShipment->origin->lng,
            $activeShipment->destination->lat,
            $activeShipment->destination->lng,
        );
        $remainingDist = $this->haversineKm(
            $position->lat,
            $position->lng,
            $activeShipment->destination->lat,
            $activeShipment->destination->lng,
        );

        if ($totalDist <= 0.5) {
            return $activeShipment->progress_percent;
        }

        $ratio = max(0.0, min(1.0, 1.0 - ($remainingDist / $totalDist)));
        $progressPercent = (int) round($ratio * 100);
        $activeShipment->update(['progress_percent' => $progressPercent]);

        return $progressPercent;
    }

    public function haversineKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earthRadiusKm = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);

        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 2 * $earthRadiusKm * asin(min(1.0, sqrt($a)));
    }
}
