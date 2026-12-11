<?php

namespace App\Services;

use App\Enums\DispatchStatus;
use App\Enums\ShipmentStatus;
use App\Events\ShipmentStatusChanged;
use App\Exceptions\DomainConflictException;
use App\Models\DispatchAssignment;
use App\Models\FreightUnit;
use App\Models\Location;
use App\Models\ProofOfDelivery;
use App\Models\Shipment;
use App\Models\ShipmentStop;
use App\Models\ShipmentTrackingLink;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Spatie\Activitylog\Models\Activity;

class ShipmentService
{
    /**
     * Allowed forward and exception transitions for shipment statuses.
     *
     * @var array<string, array<int, string>>
     */
    private const ALLOWED_TRANSITIONS = [
        'queued' => ['scheduled', 'loading', 'cancelled'],
        'scheduled' => ['queued', 'loading', 'in_transit', 'delayed', 'cancelled'],
        'loading' => ['scheduled', 'in_transit', 'delayed', 'cancelled'],
        'in_transit' => ['delayed', 'delivered', 'cancelled'],
        'delayed' => ['in_transit', 'delivered', 'cancelled'],
        'delivered' => [],
        'cancelled' => ['queued'],
    ];

    public function list(Request $request): LengthAwarePaginator
    {
        return Shipment::query()
            ->with(['origin', 'destination', 'vehicle', 'driver.user', 'dispatcher', 'proofOfDelivery', 'activeTrackingLink'])
            ->withCount('freightUnits')
            ->withSum('freightUnits', 'weight_kg')
            ->filterQuery($request, [
                'filters' => [
                    'status' => 'status',
                    'vehicle_id' => 'vehicle_id',
                    'driver_id' => 'driver_id',
                    'origin_id' => 'origin_id',
                    'destination_id' => 'destination_id',
                    'region' => fn ($q, $val) => $q->whereHas('origin', fn ($oq) => $oq->where('region', $val)),
                ],
                'sorts' => [
                    'reference',
                    'status',
                    'scheduled_start',
                    'scheduled_end',
                    'progress_percent',
                    'revenue',
                    'distance_km',
                    'freight_units_sum_weight_kg',
                    'created_at',
                ],
                'searchable' => ['reference', 'customer_name', 'origin.city', 'destination.city', 'vehicle.plate', 'driver.user.name'],
                'default_sort' => '-scheduled_start',
            ])
            ->paginate(Shipment::resolvePerPage($request));
    }

    public function create(array $data, User $actor): Shipment
    {
        return DB::transaction(function () use ($data, $actor): Shipment {
            $region = $data['region'] ?? 'US';

            $origin = ! empty($data['origin_id'])
                ? Location::findOrFail($data['origin_id'])
                : $this->resolveLocation(
                    city: (string) $data['origin_city'],
                    country: (string) ($data['origin_country'] ?? ($region === 'EU' ? 'EU' : 'USA')),
                    address: (string) ($data['origin_address'] ?? $data['origin_city']),
                    region: $region,
                    type: 'warehouse',
                );

            $destination = ! empty($data['destination_id'])
                ? Location::findOrFail($data['destination_id'])
                : $this->resolveLocation(
                    city: (string) $data['destination_city'],
                    country: (string) ($data['destination_country'] ?? ($region === 'EU' ? 'EU' : 'USA')),
                    address: (string) ($data['destination_address'] ?? $data['destination_city']),
                    region: $region,
                    type: 'customer',
                );

            $prefix = $origin->region === 'EU' ? 'EUR' : 'USA';

            $reference = $data['reference'] ?? sprintf('%s-%08d', $prefix, random_int(10000000, 99999999));
            $initialStatus = $data['status']
                ?? (($data['vehicle_id'] ?? null) && ($data['driver_id'] ?? null)
                    ? ShipmentStatus::Scheduled->value
                    : ShipmentStatus::Queued->value);

            $distanceKm = isset($data['distance_km'])
                ? (float) $data['distance_km']
                : $this->estimateDistanceKm($origin->lat, $origin->lng, $destination->lat, $destination->lng);

            $shipment = Shipment::create([
                'reference' => strtoupper($reference),
                'origin_id' => $origin->id,
                'destination_id' => $destination->id,
                'customer_name' => $data['customer_name'] ?? null,
                'status' => $initialStatus,
                'progress_percent' => $initialStatus === ShipmentStatus::Scheduled->value ? 5 : 0,
                'vehicle_id' => $data['vehicle_id'] ?? null,
                'driver_id' => $data['driver_id'] ?? null,
                'scheduled_start' => $data['scheduled_start'],
                'scheduled_end' => $data['scheduled_end'],
                'dispatcher_id' => $actor->id,
                'distance_km' => $distanceKm,
                'revenue' => $data['revenue'] ?? round(max(650, $distanceKm * 2.85), 2),
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($data['freight_units'] ?? [] as $unit) {
                $shipment->freightUnits()->create([
                    'reference' => $unit['reference'] ?? (string) random_int(6000000000, 6999999999),
                    'description' => $unit['description'],
                    'weight_kg' => $unit['weight_kg'],
                    'pallets' => $unit['pallets'] ?? 1,
                    'route_code' => $unit['route_code'],
                    'status' => 'unassigned',
                    'fragile' => $unit['fragile'] ?? false,
                    'temperature_controlled' => $unit['temperature_controlled'] ?? false,
                    'priority' => $unit['priority'] ?? 'standard',
                ]);
            }

            DispatchAssignment::create([
                'shipment_id' => $shipment->id,
                'vehicle_id' => $shipment->vehicle_id,
                'driver_id' => $shipment->driver_id,
                'status' => ($shipment->vehicle_id && $shipment->driver_id)
                    ? DispatchStatus::Assigned->value
                    : DispatchStatus::Unassigned->value,
            ]);

            // Auto-create shareable customer tracking link and initial pickup/delivery stops
            $defaultExpiryDays = (int) config('haulora.tracking.default_expiry_days', 30);
            ShipmentTrackingLink::create([
                'shipment_id' => $shipment->id,
                'is_active' => true,
                'allow_documents' => true,
                'expires_at' => $defaultExpiryDays > 0 ? now()->addDays($defaultExpiryDays) : null,
                'created_by' => $actor->id,
            ]);

            ShipmentStop::create([
                'shipment_id' => $shipment->id,
                'sequence' => 1,
                'type' => 'pickup',
                'location_id' => $origin->id,
                'name' => $origin->name,
                'address' => $origin->address,
                'city' => $origin->city,
                'country' => $origin->country,
                'lat' => $origin->lat,
                'lng' => $origin->lng,
                'status' => $initialStatus === ShipmentStatus::Loading->value ? 'arrived' : 'pending',
                'planned_arrival_at' => $shipment->scheduled_start?->copy()->subMinutes(45),
                'planned_departure_at' => $shipment->scheduled_start,
                'notes' => 'Origin pickup & loading dock.',
            ]);

            ShipmentStop::create([
                'shipment_id' => $shipment->id,
                'sequence' => 2,
                'type' => 'delivery',
                'location_id' => $destination->id,
                'name' => $destination->name,
                'address' => $destination->address,
                'city' => $destination->city,
                'country' => $destination->country,
                'lat' => $destination->lat,
                'lng' => $destination->lng,
                'status' => 'pending',
                'planned_arrival_at' => $shipment->scheduled_end,
                'planned_departure_at' => $shipment->scheduled_end?->copy()->addMinutes(45),
                'notes' => 'Consignee delivery dock & e-POD capture.',
            ]);

            activity('shipments')
                ->causedBy($actor)
                ->performedOn($shipment)
                ->withProperties(['status' => $initialStatus])
                ->log("Created shipment {$shipment->reference}");

            return $shipment->load(['origin', 'destination', 'vehicle', 'driver.user', 'freightUnits', 'activeTrackingLink', 'stops']);
        });
    }

    public function update(Shipment $shipment, array $data): Shipment
    {
        $shipment->update($data);

        return $shipment->fresh()->load(['origin', 'destination', 'vehicle', 'driver.user', 'freightUnits', 'proofOfDelivery']);
    }

    public function updateStatus(
        Shipment $shipment,
        string $newStatus,
        User $actor,
        ?int $progressPercent = null,
        ?string $note = null,
    ): Shipment {
        $currentStatus = $shipment->status instanceof ShipmentStatus
            ? $shipment->status->value
            : (string) $shipment->status;

        if ($currentStatus === $newStatus) {
            return $shipment->load(['origin', 'destination', 'vehicle', 'driver.user', 'freightUnits', 'proofOfDelivery']);
        }

        $allowed = self::ALLOWED_TRANSITIONS[$currentStatus] ?? [];
        if (! in_array($newStatus, $allowed, true)) {
            throw new DomainConflictException(
                message: "Cannot transition shipment from '{$currentStatus}' to '{$newStatus}'.",
                errors: ['status' => ["Transition from {$currentStatus} to {$newStatus} is not permitted."]],
                statusCode: 422,
                errorCode: 'INVALID_STATUS_TRANSITION',
            );
        }

        return DB::transaction(function () use ($shipment, $currentStatus, $newStatus, $actor, $progressPercent, $note): Shipment {
            $update = [
                'status' => $newStatus,
                'progress_percent' => $progressPercent ?? match ($newStatus) {
                    ShipmentStatus::Delivered->value => 100,
                    ShipmentStatus::InTransit->value => max(25, $shipment->progress_percent),
                    ShipmentStatus::Loading->value => max(15, $shipment->progress_percent),
                    ShipmentStatus::Scheduled->value => max(5, $shipment->progress_percent),
                    ShipmentStatus::Queued->value, ShipmentStatus::Cancelled->value => 0,
                    default => $shipment->progress_percent,
                },
            ];

            if ($newStatus === ShipmentStatus::InTransit->value && $shipment->actual_start === null) {
                $update['actual_start'] = now();
            }

            if ($newStatus === ShipmentStatus::Delivered->value && $shipment->actual_end === null) {
                $update['actual_end'] = now();
            }

            $shipment->update($update);

            // Sync dispatch board column if an assignment exists
            $dispatchMap = [
                ShipmentStatus::InTransit->value => DispatchStatus::EnRoute->value,
                ShipmentStatus::Delayed->value => DispatchStatus::EnRoute->value,
                ShipmentStatus::Delivered->value => DispatchStatus::Completed->value,
            ];
            if (isset($dispatchMap[$newStatus])) {
                $shipment->dispatchAssignment()?->update(['status' => $dispatchMap[$newStatus]]);
            }

            activity('shipments')
                ->causedBy($actor)
                ->performedOn($shipment)
                ->withProperties([
                    'previous_status' => $currentStatus,
                    'status' => $newStatus,
                    'note' => $note,
                ])
                ->log($note ?: "Shipment {$shipment->reference} moved from {$currentStatus} to {$newStatus}");

            event(new ShipmentStatusChanged($shipment->fresh(), $currentStatus, $newStatus));

            return $shipment->fresh()->load(['origin', 'destination', 'vehicle', 'driver.user', 'freightUnits', 'proofOfDelivery']);
        });
    }

    public function recordProofOfDelivery(
        Shipment $shipment,
        array $data,
        User $actor,
        ?UploadedFile $signature = null,
        ?UploadedFile $photo = null,
    ): ProofOfDelivery {
        return DB::transaction(function () use ($shipment, $data, $actor, $signature, $photo): ProofOfDelivery {
            $sigPath = $signature
                ? $signature->store("pod/signatures/{$shipment->public_id}", 'public')
                : ($data['signature_path'] ?? null);
            $photoPath = $photo
                ? $photo->store("pod/photos/{$shipment->public_id}", 'public')
                : ($data['photo_path'] ?? null);

            $pod = ProofOfDelivery::updateOrCreate(
                ['shipment_id' => $shipment->id],
                [
                    'signed_by' => $data['signed_by'],
                    'signature_path' => $sigPath,
                    'photo_path' => $photoPath,
                    'notes' => $data['notes'] ?? null,
                    'delivered_at' => $data['delivered_at'] ?? now(),
                ]
            );

            $previousStatus = $shipment->status instanceof ShipmentStatus
                ? $shipment->status->value
                : (string) $shipment->status;

            $shipment->update([
                'status' => ShipmentStatus::Delivered->value,
                'progress_percent' => 100,
                'actual_end' => $pod->delivered_at,
            ]);

            $shipment->freightUnits()->update(['status' => 'delivered']);
            $shipment->dispatchAssignment()?->update(['status' => DispatchStatus::Completed->value]);

            activity('shipments')
                ->causedBy($actor)
                ->performedOn($shipment)
                ->withProperties(['signed_by' => $pod->signed_by])
                ->log("Proof of delivery recorded for {$shipment->reference} by {$pod->signed_by}");

            if ($previousStatus !== ShipmentStatus::Delivered->value) {
                event(new ShipmentStatusChanged($shipment->fresh(), $previousStatus, ShipmentStatus::Delivered->value));
            }

            return $pod;
        });
    }

    /**
     * Build chronological timeline for a shipment from activity logs and lifecycle timestamps.
     *
     * @return array<int, array<string, mixed>>
     */
    public function getTimeline(Shipment $shipment): array
    {
        $activities = Activity::with('causer')
            ->where('subject_type', Shipment::class)
            ->where('subject_id', $shipment->id)
            ->orderBy('created_at')
            ->get();

        if ($activities->isNotEmpty()) {
            return $activities->map(fn (Activity $act) => [
                'id' => $act->id,
                'event' => $act->event ?? 'updated',
                'description' => $act->description,
                'status' => $act->properties->get('status') ?? $act->properties->get('attributes')['status'] ?? null,
                'actor' => $act->causer?->name ?? 'System',
                'occurred_at' => $act->created_at?->toIso8601String(),
            ])->values()->all();
        }

        $entries = [
            [
                'id' => 'created',
                'event' => 'created',
                'description' => "Shipment {$shipment->reference} registered in Haulora TMS.",
                'status' => ShipmentStatus::Queued->value,
                'actor' => $shipment->dispatcher?->name ?? 'System',
                'occurred_at' => $shipment->created_at?->toIso8601String(),
            ],
        ];

        if ($shipment->actual_start) {
            $entries[] = [
                'id' => 'departed',
                'event' => 'in_transit',
                'description' => 'Departed origin facility; GPS tracking active.',
                'status' => ShipmentStatus::InTransit->value,
                'actor' => $shipment->driver?->user?->name ?? 'Driver',
                'occurred_at' => $shipment->actual_start->toIso8601String(),
            ];
        }

        if ($shipment->actual_end) {
            $entries[] = [
                'id' => 'delivered',
                'event' => 'delivered',
                'description' => 'Arrived at destination terminal and completed delivery.',
                'status' => ShipmentStatus::Delivered->value,
                'actor' => $shipment->proofOfDelivery?->signed_by ?? 'Receiver',
                'occurred_at' => $shipment->actual_end->toIso8601String(),
            ];
        }

        return $entries;
    }

    public function addFreightUnit(Shipment $shipment, array $data): FreightUnit
    {
        return $shipment->freightUnits()->create([
            'reference' => $data['reference'] ?? (string) random_int(6000000000, 6999999999),
            'description' => $data['description'],
            'weight_kg' => $data['weight_kg'],
            'pallets' => $data['pallets'] ?? 1,
            'route_code' => $data['route_code'],
            'status' => $data['status'] ?? 'unassigned',
            'fragile' => $data['fragile'] ?? false,
            'temperature_controlled' => $data['temperature_controlled'] ?? false,
            'priority' => $data['priority'] ?? 'standard',
        ]);
    }

    private function resolveLocation(
        string $city,
        string $country,
        string $address,
        string $region,
        string $type,
    ): Location {
        $existing = Location::query()
            ->whereRaw('LOWER(city) = ?', [strtolower(trim($city))])
            ->where('region', $region)
            ->first();

        if ($existing) {
            return $existing;
        }

        $defaultCoords = $region === 'EU'
            ? ['lat' => 51.9244, 'lng' => 4.4777]
            : ['lat' => 41.8781, 'lng' => -87.6298];

        return Location::create([
            'name' => trim($city).' Logistics Hub',
            'address' => trim($address) !== '' ? trim($address) : trim($city),
            'city' => trim($city),
            'country' => trim($country) !== '' ? trim($country) : ($region === 'EU' ? 'EU' : 'USA'),
            'region' => $region,
            'lat' => $defaultCoords['lat'],
            'lng' => $defaultCoords['lng'],
            'type' => $type,
        ]);
    }

    private function estimateDistanceKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        if (abs($lat1 - $lat2) < 0.0001 && abs($lng1 - $lng2) < 0.0001) {
            return 450.0;
        }

        $earthRadius = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return round(2 * $earthRadius * asin(min(1.0, sqrt($a))) * 1.18, 1);
    }
}
