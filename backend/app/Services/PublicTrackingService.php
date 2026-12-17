<?php

namespace App\Services;

use App\Enums\ShipmentStatus;
use App\Exceptions\DomainConflictException;
use App\Models\Shipment;
use App\Models\ShipmentDocument;
use App\Models\ShipmentStop;
use App\Models\ShipmentTrackingLink;
use App\Models\User;
use App\Support\FleetCache;
use Barryvdh\DomPDF\Facade\Pdf;
use Barryvdh\DomPDF\PDF as DomPdfDocument;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class PublicTrackingService
{
    public const PUBLIC_DOCUMENT_TYPES = ['BOL', 'POD', 'Packing List'];

    public function __construct(
        private readonly TrackingService $trackingService,
        private readonly ShipmentService $shipmentService,
        private readonly SettingsService $settingsService,
        private readonly FleetCache $cache,
    ) {}

    public function ensureActiveLink(
        Shipment $shipment,
        ?User $actor = null,
        ?int $expiresInDays = null,
        bool $allowDocuments = true,
    ): ShipmentTrackingLink {
        $existing = $shipment->activeTrackingLink()->first();
        if ($existing && $existing->isAccessible()) {
            return $existing;
        }

        return $this->createNewLink($shipment, $actor, $expiresInDays, $allowDocuments);
    }

    public function rotateLink(
        Shipment $shipment,
        ?User $actor = null,
        ?int $expiresInDays = null,
        bool $allowDocuments = true,
    ): ShipmentTrackingLink {
        $newLink = DB::transaction(function () use ($shipment, $actor, $expiresInDays, $allowDocuments): ShipmentTrackingLink {
            $shipment->trackingLinks()
                ->where('is_active', true)
                ->update([
                    'is_active' => false,
                    'revoked_at' => now(),
                ]);

            return $this->createNewLink($shipment, $actor, $expiresInDays, $allowDocuments);
        });

        $this->cache->forgetPublicTrackingForShipment($shipment);

        return $newLink;
    }

    public function updateLink(Shipment $shipment, array $data): ShipmentTrackingLink
    {
        $link = $shipment->trackingLinks()->latest()->first();

        if (! $link) {
            return $this->createNewLink(
                shipment: $shipment,
                expiresInDays: isset($data['expires_in_days']) ? (int) $data['expires_in_days'] : null,
                allowDocuments: (bool) ($data['allow_documents'] ?? true),
            );
        }

        $update = [];
        if (array_key_exists('allow_documents', $data)) {
            $update['allow_documents'] = (bool) $data['allow_documents'];
        }
        if (array_key_exists('is_active', $data)) {
            $isActive = (bool) $data['is_active'];
            $update['is_active'] = $isActive;
            $update['revoked_at'] = $isActive ? null : now();
        }
        if (array_key_exists('expires_at', $data)) {
            $update['expires_at'] = $data['expires_at'] ? Carbon::parse($data['expires_at']) : null;
        } elseif (array_key_exists('expires_in_days', $data)) {
            $days = (int) $data['expires_in_days'];
            $update['expires_at'] = $days > 0 ? now()->addDays($days) : null;
        }

        $link->update($update);
        $this->cache->forgetPublicTrackingToken($link->token);

        return $link->fresh();
    }

    public function revokeLink(Shipment $shipment): void
    {
        $this->cache->forgetPublicTrackingForShipment($shipment);

        $shipment->trackingLinks()
            ->where('is_active', true)
            ->update([
                'is_active' => false,
                'revoked_at' => now(),
            ]);
    }

    public function resolveAccessibleLink(string $token, bool $withRelations = true): ShipmentTrackingLink
    {
        $query = ShipmentTrackingLink::query();
        if ($withRelations) {
            $query->with(self::publicTrackingRelations());
        }

        $link = $query->where('token', $token)->first();

        if (! $link || $link->shipment_id === null || ($withRelations && ! $link->shipment)) {
            throw new DomainConflictException(
                message: 'This tracking link is invalid or could not be found.',
                statusCode: 404,
                errorCode: 'TRACKING_LINK_NOT_FOUND',
            );
        }

        if (! $link->is_active || $link->revoked_at !== null) {
            throw new DomainConflictException(
                message: 'This tracking link has been revoked by the carrier.',
                statusCode: 410,
                errorCode: 'TRACKING_LINK_REVOKED',
            );
        }

        if ($link->expires_at !== null && $link->expires_at->isPast()) {
            throw new DomainConflictException(
                message: 'This tracking link has expired.',
                statusCode: 410,
                errorCode: 'TRACKING_LINK_EXPIRED',
            );
        }

        return $link;
    }

    public function seedDefaultStops(Shipment $shipment): void
    {
        if ($shipment->stops()->exists()) {
            return;
        }

        $shipment->loadMissing(['origin', 'destination']);

        $status = $shipment->status instanceof ShipmentStatus
            ? $shipment->status->value
            : (string) $shipment->status;

        $pickupStatus = match ($status) {
            ShipmentStatus::Queued->value, ShipmentStatus::Scheduled->value => 'pending',
            ShipmentStatus::Loading->value => 'arrived',
            default => 'completed',
        };

        $deliveryStatus = match ($status) {
            ShipmentStatus::Delivered->value => 'completed',
            ShipmentStatus::Delayed->value => 'delayed',
            ShipmentStatus::InTransit->value => $shipment->progress_percent >= 75 ? 'approaching' : 'pending',
            default => 'pending',
        };

        if ($shipment->origin) {
            $shipment->stops()->create([
                'sequence' => 1,
                'type' => 'pickup',
                'location_id' => $shipment->origin->id,
                'name' => $shipment->origin->name,
                'address' => $shipment->origin->address,
                'city' => $shipment->origin->city,
                'country' => $shipment->origin->country,
                'lat' => $shipment->origin->lat,
                'lng' => $shipment->origin->lng,
                'status' => $pickupStatus,
                'planned_arrival_at' => $shipment->scheduled_start?->copy()->subMinutes(45),
                'planned_departure_at' => $shipment->scheduled_start,
                'actual_arrival_at' => in_array($pickupStatus, ['arrived', 'completed'], true) ? ($shipment->actual_start ?? now()) : null,
                'actual_departure_at' => $pickupStatus === 'completed' ? ($shipment->actual_start ?? now()) : null,
                'notes' => 'Origin pickup & loading dock.',
            ]);
        }

        if ($shipment->destination) {
            $shipment->stops()->create([
                'sequence' => 2,
                'type' => 'delivery',
                'location_id' => $shipment->destination->id,
                'name' => $shipment->destination->name,
                'address' => $shipment->destination->address,
                'city' => $shipment->destination->city,
                'country' => $shipment->destination->country,
                'lat' => $shipment->destination->lat,
                'lng' => $shipment->destination->lng,
                'status' => $deliveryStatus,
                'planned_arrival_at' => $shipment->scheduled_end,
                'planned_departure_at' => $shipment->scheduled_end?->copy()->addMinutes(45),
                'actual_arrival_at' => $deliveryStatus === 'completed' ? ($shipment->actual_end ?? now()) : null,
                'actual_departure_at' => $deliveryStatus === 'completed' ? ($shipment->actual_end ?? now()) : null,
                'notes' => 'Consignee delivery dock & POD capture.',
            ]);
        }
    }

    public function syncStopsForShipmentStatus(Shipment $shipment, string $newStatus): void
    {
        $stops = $shipment->stops()->orderBy('sequence')->get();
        if ($stops->isEmpty()) {
            return;
        }

        $pickupStop = $stops->firstWhere('type', 'pickup') ?? $stops->first();
        $deliveryStop = $stops->last(fn (ShipmentStop $s) => $s->type === 'delivery') ?? $stops->last();

        if ($newStatus === ShipmentStatus::Loading->value && $pickupStop && $pickupStop->status === 'pending') {
            $pickupStop->update([
                'status' => 'arrived',
                'actual_arrival_at' => $pickupStop->actual_arrival_at ?? now(),
            ]);
        }

        if ($newStatus === ShipmentStatus::InTransit->value) {
            if ($pickupStop && $pickupStop->status !== 'completed') {
                $pickupStop->update([
                    'status' => 'completed',
                    'actual_arrival_at' => $pickupStop->actual_arrival_at ?? ($shipment->actual_start ?? now()),
                    'actual_departure_at' => $pickupStop->actual_departure_at ?? ($shipment->actual_start ?? now()),
                ]);
            }

            $nextStop = $stops->first(fn (ShipmentStop $s) => $s->id !== $pickupStop?->id && in_array($s->status, ['pending', 'delayed'], true));
            if ($nextStop) {
                $nextStop->update(['status' => 'approaching']);
            }
        }

        if ($newStatus === ShipmentStatus::Delayed->value) {
            $activeStop = $stops->first(fn (ShipmentStop $s) => in_array($s->status, ['approaching', 'arrived', 'pending'], true))
                ?? $deliveryStop;
            if ($activeStop && $activeStop->status !== 'completed') {
                $activeStop->update(['status' => 'delayed']);
            }
        }

        if ($newStatus === ShipmentStatus::Delivered->value) {
            $now = $shipment->actual_end ?? now();
            foreach ($stops as $stop) {
                if (! in_array($stop->status, ['completed', 'skipped'], true)) {
                    $stop->update([
                        'status' => 'completed',
                        'actual_arrival_at' => $stop->actual_arrival_at ?? $now,
                        'actual_departure_at' => $stop->actual_departure_at ?? $now,
                    ]);
                }
            }
        }
    }

    /**
     * Build a customer-safe, unauthenticated tracking payload for /track/{token}.
     *
     * @return array<string, mixed>
     */
    public function getPublicPayload(ShipmentTrackingLink $link, bool $recordView = true): array
    {
        if ($recordView) {
            // Single-row atomic update bypasses Eloquent model events so views don't bust the payload cache
            ShipmentTrackingLink::whereKey($link->id)->update([
                'view_count' => DB::raw('view_count + 1'),
                'last_viewed_at' => now(),
            ]);
        }

        return $this->cache->rememberDirect(
            $this->cache->publicTrackingKey($link->token),
            $this->cache->ttl('public_tracking', 15),
            function () use ($link): array {
                $link->loadMissing(self::publicTrackingRelations());

                if (! $link->shipment) {
                    throw new DomainConflictException(
                        message: 'This tracking link is invalid or could not be found.',
                        statusCode: 404,
                        errorCode: 'TRACKING_LINK_NOT_FOUND',
                    );
                }

                return $this->assemblePublicPayload($link);
            },
        );
    }

    /**
     * @return array<int, string>
     */
    private static function publicTrackingRelations(): array
    {
        return [
            'shipment.origin',
            'shipment.destination',
            'shipment.vehicle.latestPosition',
            'shipment.vehicle.depot',
            'shipment.driver.user',
            'shipment.freightUnits',
            'shipment.documents',
            'shipment.proofOfDelivery',
            'shipment.stops',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function assemblePublicPayload(ShipmentTrackingLink $link): array
    {
        $shipment = $link->shipment;
        $status = $shipment->status instanceof ShipmentStatus
            ? $shipment->status->value
            : (string) $shipment->status;

        $company = $this->settingsService->getCompanySettings();
        $live = $this->resolveLiveLocationAndEta($shipment, $status);
        $stops = $this->buildStopsPayload($shipment, $status);
        $routePoints = $this->resolveRoutePoints($shipment);
        $documents = $this->buildPublicDocuments($link, $shipment);
        $pod = $shipment->proofOfDelivery;

        $timeline = collect($this->shipmentService->getTimeline($shipment))
            ->map(fn (array $entry) => [
                'id' => $entry['id'],
                'event' => $entry['event'],
                'description' => $entry['description'],
                'status' => $entry['status'],
                'occurred_at' => $entry['occurred_at'],
            ])
            ->values()
            ->all();

        $driverFullName = $shipment->driver?->user?->name;
        $driverDisplayName = null;
        if ($driverFullName) {
            $parts = preg_split('/\s+/', trim($driverFullName)) ?: [];
            $driverDisplayName = count($parts) > 1
                ? $parts[0].' '.strtoupper(substr(end($parts), 0, 1)).'.'
                : $parts[0];
        }

        $bolUrl = $link->allow_documents
            ? route('api.v1.public.track.documents.bol', ['token' => $link->token])
            : null;

        $hasPod = $pod !== null
            || $shipment->documents->contains(fn (ShipmentDocument $d) => strtoupper($d->type) === 'POD' && ! empty($d->file_path) && Storage::disk('public')->exists($d->file_path));

        $podUrl = ($link->allow_documents && $hasPod)
            ? route('api.v1.public.track.documents.pod', ['token' => $link->token])
            : null;

        $hasSig = $pod && ! empty($pod->signature_path) && Storage::disk('public')->exists($pod->signature_path);
        $hasPhoto = $pod && ! empty($pod->photo_path) && Storage::disk('public')->exists($pod->photo_path);

        return [
            'token' => $link->token,
            'carrier' => [
                'company_name' => $company?->company_name ?? 'Waygrid Logistics',
                'distance_unit' => $company?->distance_unit ?? 'km',
                'weight_unit' => $company?->weight_unit ?? 'kg',
            ],
            'shipment' => [
                'reference' => $shipment->reference,
                'customer_name' => $shipment->customer_name ?? 'Valued Customer',
                'status' => $status,
                'progress_percent' => $shipment->progress_percent,
                'distance_km' => $shipment->distance_km,
                'remaining_km' => $live['remaining_km'],
                'scheduled_start' => $shipment->scheduled_start?->toIso8601String(),
                'scheduled_end' => $shipment->scheduled_end?->toIso8601String(),
                'actual_start' => $shipment->actual_start?->toIso8601String(),
                'actual_end' => $shipment->actual_end?->toIso8601String(),
                'eta' => $live['eta'],
                'eta_status' => $live['eta_status'],
                'origin' => $shipment->origin ? [
                    'name' => $shipment->origin->name,
                    'address' => $shipment->origin->address,
                    'city' => $shipment->origin->city,
                    'country' => $shipment->origin->country,
                    'region' => $shipment->origin->region,
                    'lat' => (float) $shipment->origin->lat,
                    'lng' => (float) $shipment->origin->lng,
                ] : null,
                'destination' => $shipment->destination ? [
                    'name' => $shipment->destination->name,
                    'address' => $shipment->destination->address,
                    'city' => $shipment->destination->city,
                    'country' => $shipment->destination->country,
                    'region' => $shipment->destination->region,
                    'lat' => (float) $shipment->destination->lat,
                    'lng' => (float) $shipment->destination->lng,
                ] : null,
                'vehicle' => $shipment->vehicle ? [
                    'plate' => $shipment->vehicle->plate,
                    'make' => $shipment->vehicle->make,
                    'model' => $shipment->vehicle->model,
                    'type' => $shipment->vehicle->type,
                ] : null,
                'driver_display_name' => $driverDisplayName,
                'total_weight_kg' => round((float) $shipment->freightUnits->sum('weight_kg'), 2),
                'total_pallets' => (int) $shipment->freightUnits->sum('pallets'),
                'freight_units_count' => $shipment->freightUnits->count(),
            ],
            'live_location' => $live['location'],
            'route_points' => $routePoints,
            'stops' => $stops,
            'freight_units' => $shipment->freightUnits->map(fn ($u) => [
                'reference' => $u->reference,
                'description' => $u->description,
                'weight_kg' => (float) $u->weight_kg,
                'pallets' => (int) $u->pallets,
                'fragile' => (bool) $u->fragile,
                'temperature_controlled' => (bool) $u->temperature_controlled,
                'priority' => $u->priority,
            ])->values()->all(),
            'timeline' => $timeline,
            'documents' => [
                'allowed' => (bool) $link->allow_documents,
                'bol_pdf_url' => $bolUrl,
                'pod_pdf_url' => $podUrl,
                'files' => $documents,
            ],
            'proof_of_delivery' => $pod ? [
                'signed_by' => $pod->signed_by,
                'delivered_at' => $pod->delivered_at?->toIso8601String(),
                'notes' => $pod->notes,
                'signature_url' => $hasSig
                    ? route('api.v1.public.track.pod.signature', ['token' => $link->token])
                    : null,
                'photo_url' => $hasPhoto
                    ? route('api.v1.public.track.pod.photo', ['token' => $link->token])
                    : null,
            ] : null,
            'tracking_link' => [
                'expires_at' => $link->expires_at?->toIso8601String(),
                'allow_documents' => (bool) $link->allow_documents,
                'refreshed_at' => now()->toIso8601String(),
            ],
        ];
    }

    public function generateBolPdf(Shipment $shipment): DomPdfDocument
    {
        $shipment->loadMissing(['origin', 'destination', 'vehicle', 'driver.user', 'freightUnits', 'stops']);
        $company = $this->settingsService->getCompanySettings();

        return Pdf::loadView('documents.bol', [
            'shipment' => $shipment,
            'company' => $company,
            'generatedAt' => now()->format('Y-m-d H:i T'),
        ])->setPaper('a4');
    }

    public function generatePodPdf(Shipment $shipment): DomPdfDocument
    {
        $shipment->loadMissing(['origin', 'destination', 'vehicle', 'driver.user', 'freightUnits', 'proofOfDelivery']);
        $company = $this->settingsService->getCompanySettings();
        $pod = $shipment->proofOfDelivery;

        $signatureDataUri = null;
        if ($pod && ! empty($pod->signature_path) && Storage::disk('public')->exists($pod->signature_path)) {
            $bytes = Storage::disk('public')->get($pod->signature_path);
            $mime = Storage::disk('public')->mimeType($pod->signature_path) ?: 'image/png';
            $signatureDataUri = 'data:'.$mime.';base64,'.base64_encode($bytes);
        }

        $photoDataUri = null;
        if ($pod && ! empty($pod->photo_path) && Storage::disk('public')->exists($pod->photo_path)) {
            $bytes = Storage::disk('public')->get($pod->photo_path);
            $mime = Storage::disk('public')->mimeType($pod->photo_path) ?: 'image/jpeg';
            $photoDataUri = 'data:'.$mime.';base64,'.base64_encode($bytes);
        }

        return Pdf::loadView('documents.pod', [
            'shipment' => $shipment,
            'pod' => $pod,
            'company' => $company,
            'signatureDataUri' => $signatureDataUri,
            'photoDataUri' => $photoDataUri,
            'generatedAt' => now()->format('Y-m-d H:i T'),
        ])->setPaper('a4');
    }

    private function createNewLink(
        Shipment $shipment,
        ?User $actor = null,
        ?int $expiresInDays = null,
        bool $allowDocuments = true,
    ): ShipmentTrackingLink {
        $days = $expiresInDays ?? (int) config('haulora.tracking.default_expiry_days', 30);

        return ShipmentTrackingLink::create([
            'shipment_id' => $shipment->id,
            'token' => ShipmentTrackingLink::generateToken(),
            'is_active' => true,
            'allow_documents' => $allowDocuments,
            'expires_at' => $days > 0 ? now()->addDays($days) : null,
            'created_by' => $actor?->id,
        ]);
    }

    /**
     * @return array{
     *     location: array<string, mixed>|null,
     *     eta: string|null,
     *     eta_status: string,
     *     remaining_km: float
     * }
     */
    private function resolveLiveLocationAndEta(Shipment $shipment, string $status): array
    {
        $pos = $shipment->vehicle?->latestPosition;
        $origin = $shipment->origin;
        $dest = $shipment->destination;

        $lat = null;
        $lng = null;
        $speed = 0.0;
        $heading = 0.0;
        $recordedAt = null;
        $isLive = false;

        if ($pos) {
            $lat = (float) $pos->lat;
            $lng = (float) $pos->lng;
            $speed = (float) $pos->speed;
            $heading = (float) $pos->heading;
            $recordedAt = $pos->recorded_at?->toIso8601String();
            $isLive = in_array($status, [ShipmentStatus::InTransit->value, ShipmentStatus::Delayed->value, ShipmentStatus::Loading->value], true);
        } elseif ($origin && $dest) {
            $ratio = match ($status) {
                ShipmentStatus::Delivered->value => 1.0,
                ShipmentStatus::Queued->value, ShipmentStatus::Scheduled->value, ShipmentStatus::Loading->value => 0.0,
                default => max(0.05, min(0.95, $shipment->progress_percent / 100)),
            };
            $lat = round((float) $origin->lat + ((float) $dest->lat - (float) $origin->lat) * $ratio, 6);
            $lng = round((float) $origin->lng + ((float) $dest->lng - (float) $origin->lng) * $ratio, 6);
            $speed = $status === ShipmentStatus::InTransit->value ? 78.0 : 0.0;
            $recordedAt = now()->toIso8601String();
        }

        $remainingKm = 0.0;
        if ($status === ShipmentStatus::Delivered->value) {
            $remainingKm = 0.0;
        } elseif ($lat !== null && $lng !== null && $dest) {
            $remainingKm = round(
                $this->trackingService->haversineKm($lat, $lng, (float) $dest->lat, (float) $dest->lng) * 1.15,
                1
            );
        } else {
            $remainingKm = round(max(0.0, $shipment->distance_km * (1 - ($shipment->progress_percent / 100))), 1);
        }

        $eta = $shipment->actual_end?->toIso8601String()
            ?? $shipment->scheduled_end?->toIso8601String();

        if (in_array($status, [ShipmentStatus::InTransit->value, ShipmentStatus::Delayed->value], true) && $remainingKm > 0) {
            $effectiveSpeed = $speed > 15 ? $speed : 72.0;
            $etaMinutes = (int) round(($remainingKm / $effectiveSpeed) * 60);
            $computedEta = now()->addMinutes($etaMinutes);

            if ($status === ShipmentStatus::Delayed->value && $shipment->scheduled_end && $computedEta->lt($shipment->scheduled_end)) {
                $computedEta = $shipment->scheduled_end->copy()->addMinutes(90);
            }
            $eta = $computedEta->toIso8601String();
        }

        $etaStatus = match ($status) {
            ShipmentStatus::Delivered->value => 'delivered',
            ShipmentStatus::Delayed->value => 'delayed',
            ShipmentStatus::InTransit->value => (
                $eta && $shipment->scheduled_end && Carbon::parse($eta)->gt($shipment->scheduled_end->copy()->addMinutes(30))
                    ? 'delayed'
                    : 'on_time'
            ),
            default => 'scheduled',
        };

        return [
            'location' => $lat !== null && $lng !== null ? [
                'lat' => $lat,
                'lng' => $lng,
                'speed_kmh' => round($speed, 1),
                'heading' => round($heading, 1),
                'recorded_at' => $recordedAt,
                'is_live' => $isLive,
            ] : null,
            'eta' => $eta,
            'eta_status' => $etaStatus,
            'remaining_km' => $remainingKm,
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function buildStopsPayload(Shipment $shipment, string $status): array
    {
        if ($shipment->stops->isNotEmpty()) {
            return $shipment->stops->sortBy('sequence')->values()->map(fn (ShipmentStop $stop) => [
                'public_id' => $stop->public_id,
                'sequence' => $stop->sequence,
                'type' => $stop->type,
                'name' => $stop->name,
                'address' => $stop->address,
                'city' => $stop->city,
                'country' => $stop->country,
                'lat' => $stop->lat,
                'lng' => $stop->lng,
                'status' => $stop->status,
                'planned_arrival_at' => $stop->planned_arrival_at?->toIso8601String(),
                'planned_departure_at' => $stop->planned_departure_at?->toIso8601String(),
                'actual_arrival_at' => $stop->actual_arrival_at?->toIso8601String(),
                'actual_departure_at' => $stop->actual_departure_at?->toIso8601String(),
                'notes' => $stop->notes,
            ])->all();
        }

        // Fallback synthesized stops when a shipment has no explicit shipment_stops rows
        $stops = [];
        if ($shipment->origin) {
            $pickupStatus = match ($status) {
                ShipmentStatus::Queued->value, ShipmentStatus::Scheduled->value => 'pending',
                ShipmentStatus::Loading->value => 'arrived',
                default => 'completed',
            };
            $stops[] = [
                'public_id' => 'stop-origin',
                'sequence' => 1,
                'type' => 'pickup',
                'name' => $shipment->origin->name,
                'address' => $shipment->origin->address,
                'city' => $shipment->origin->city,
                'country' => $shipment->origin->country,
                'lat' => (float) $shipment->origin->lat,
                'lng' => (float) $shipment->origin->lng,
                'status' => $pickupStatus,
                'planned_arrival_at' => $shipment->scheduled_start?->toIso8601String(),
                'planned_departure_at' => $shipment->scheduled_start?->toIso8601String(),
                'actual_arrival_at' => $shipment->actual_start?->toIso8601String(),
                'actual_departure_at' => $shipment->actual_start?->toIso8601String(),
                'notes' => 'Origin pickup facility',
            ];
        }

        if ($shipment->destination) {
            $deliveryStatus = match ($status) {
                ShipmentStatus::Delivered->value => 'completed',
                ShipmentStatus::Delayed->value => 'delayed',
                ShipmentStatus::InTransit->value => 'approaching',
                default => 'pending',
            };
            $stops[] = [
                'public_id' => 'stop-destination',
                'sequence' => 2,
                'type' => 'delivery',
                'name' => $shipment->destination->name,
                'address' => $shipment->destination->address,
                'city' => $shipment->destination->city,
                'country' => $shipment->destination->country,
                'lat' => (float) $shipment->destination->lat,
                'lng' => (float) $shipment->destination->lng,
                'status' => $deliveryStatus,
                'planned_arrival_at' => $shipment->scheduled_end?->toIso8601String(),
                'planned_departure_at' => $shipment->scheduled_end?->toIso8601String(),
                'actual_arrival_at' => $shipment->actual_end?->toIso8601String(),
                'actual_departure_at' => $shipment->actual_end?->toIso8601String(),
                'notes' => 'Destination delivery dock',
            ];
        }

        return $stops;
    }

    /**
     * @return array<int, array{lat: float, lng: float, recorded_at: string|null}>
     */
    private function resolveRoutePoints(Shipment $shipment): array
    {
        if (! $shipment->vehicle_id) {
            return [];
        }

        $query = $shipment->vehicle->gpsPositions()->orderBy('recorded_at');
        if ($shipment->actual_start) {
            $query->where('recorded_at', '>=', $shipment->actual_start->copy()->subHours(2));
        }

        $points = $query->limit(40)->get();

        return $points->map(fn ($p) => [
            'lat' => (float) $p->lat,
            'lng' => (float) $p->lng,
            'recorded_at' => $p->recorded_at?->toIso8601String(),
        ])->values()->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function buildPublicDocuments(ShipmentTrackingLink $link, Shipment $shipment): array
    {
        if (! $link->allow_documents) {
            return [];
        }

        return $shipment->documents
            ->filter(fn (ShipmentDocument $doc) => in_array($doc->type, self::PUBLIC_DOCUMENT_TYPES, true))
            ->map(function (ShipmentDocument $doc) use ($link): array {
                $hasFile = ! empty($doc->file_path) && Storage::disk('public')->exists($doc->file_path);

                return [
                    'public_id' => $doc->public_id,
                    'name' => $doc->name,
                    'type' => $doc->type,
                    'size_kb' => $doc->size_kb,
                    'has_file' => $hasFile,
                    'uploaded_at' => $doc->created_at?->toIso8601String(),
                    'download_url' => $hasFile
                        ? route('api.v1.public.track.documents.download', [
                            'token' => $link->token,
                            'document' => $doc->public_id,
                        ])
                        : null,
                ];
            })
            ->values()
            ->all();
    }
}
