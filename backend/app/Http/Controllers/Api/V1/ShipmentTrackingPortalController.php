<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ShipmentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Shipment\StoreShipmentNotificationSubscriptionRequest;
use App\Http\Requests\Shipment\StoreShipmentStopRequest;
use App\Http\Requests\Shipment\UpdateShipmentNotificationSubscriptionRequest;
use App\Http\Requests\Shipment\UpdateShipmentStopRequest;
use App\Http\Resources\ShipmentNotificationLogResource;
use App\Http\Resources\ShipmentNotificationSubscriptionResource;
use App\Http\Resources\ShipmentStopResource;
use App\Http\Resources\ShipmentTrackingLinkResource;
use App\Models\Shipment;
use App\Models\ShipmentNotificationLog;
use App\Models\ShipmentNotificationSubscription;
use App\Models\ShipmentStop;
use App\Models\ShipmentTrackingLink;
use App\Services\CustomerNotificationService;
use App\Services\PublicTrackingService;
use App\Traits\ApiResponder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ShipmentTrackingPortalController extends Controller
{
    use ApiResponder;

    public function __construct(
        private readonly PublicTrackingService $publicTrackingService,
        private readonly CustomerNotificationService $notificationService,
    ) {}

    /**
     * Global Customer Portals overview across all shipments (links, views, subscriptions, recent logs).
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Shipment::class);

        $q = trim((string) $request->query('q', ''));
        $statusFilter = trim((string) $request->query('status', ''));

        $linksQuery = ShipmentTrackingLink::query()
            ->with([
                'shipment' => fn ($sq) => $sq
                    ->with(['origin', 'destination', 'vehicle', 'proofOfDelivery'])
                    ->withCount(['notificationSubscriptions', 'stops']),
            ])
            ->whereHas('shipment', function ($sq) use ($q, $statusFilter): void {
                if ($statusFilter !== '' && $statusFilter !== 'all') {
                    $sq->where('status', $statusFilter);
                }
                if ($q !== '') {
                    $sq->where(function ($searchQ) use ($q): void {
                        $searchQ->where('reference', 'like', "%{$q}%")
                            ->orWhere('customer_name', 'like', "%{$q}%");
                    });
                }
            })
            ->where('is_active', true)
            ->whereNull('revoked_at')
            ->latest('updated_at');

        $perPage = min(50, max(1, (int) $request->query('per_page', 15)));
        $paginator = $linksQuery->paginate($perPage);

        $items = collect($paginator->items())->map(function (ShipmentTrackingLink $link): array {
            $shipment = $link->shipment;

            return [
                'id' => $link->id,
                'public_id' => $link->public_id,
                'token' => $link->token,
                'share_url' => $link->shareUrl(),
                'is_active' => (bool) $link->is_active,
                'is_accessible' => $link->isAccessible(),
                'allow_documents' => (bool) $link->allow_documents,
                'view_count' => (int) $link->view_count,
                'last_viewed_at' => $link->last_viewed_at?->toIso8601String(),
                'expires_at' => $link->expires_at?->toIso8601String(),
                'shipment' => $shipment ? [
                    'id' => $shipment->id,
                    'public_id' => $shipment->public_id,
                    'reference' => $shipment->reference,
                    'customer_name' => $shipment->customer_name,
                    'status' => $shipment->status?->value ?? (string) $shipment->status,
                    'progress_percent' => (int) $shipment->progress_percent,
                    'origin_city' => $shipment->origin?->city,
                    'destination_city' => $shipment->destination?->city,
                    'vehicle_plate' => $shipment->vehicle?->plate,
                    'scheduled_end' => $shipment->scheduled_end?->toIso8601String(),
                    'has_pod' => $shipment->proofOfDelivery !== null,
                    'subscriptions_count' => (int) ($shipment->notification_subscriptions_count ?? 0),
                    'stops_count' => (int) ($shipment->stops_count ?? 0),
                ] : null,
            ];
        })->values()->all();

        $recentLogs = ShipmentNotificationLog::query()
            ->with('shipment:id,reference,customer_name')
            ->latest()
            ->limit(25)
            ->get()
            ->map(fn (ShipmentNotificationLog $log) => [
                'id' => $log->id,
                'public_id' => $log->public_id,
                'shipment_id' => $log->shipment_id,
                'shipment_reference' => $log->shipment?->reference,
                'customer_name' => $log->shipment?->customer_name,
                'event' => $log->event,
                'channel' => $log->channel,
                'recipient' => $log->recipient,
                'status' => $log->status,
                'response_code' => $log->response_code,
                'response_body' => $log->response_body,
                'sent_at' => $log->sent_at?->toIso8601String(),
                'created_at' => $log->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        return $this->successResponse([
            'summary' => [
                'active_links' => ShipmentTrackingLink::where('is_active', true)->whereNull('revoked_at')->count(),
                'total_views' => (int) ShipmentTrackingLink::sum('view_count'),
                'active_subscriptions' => ShipmentNotificationSubscription::where('enabled', true)->count(),
                'notifications_sent' => ShipmentNotificationLog::where('status', 'sent')->count(),
                'notifications_failed' => ShipmentNotificationLog::where('status', 'failed')->count(),
            ],
            'portals' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'recent_logs' => $recentLogs,
        ]);
    }

    public function overview(Shipment $shipment): JsonResponse
    {
        $this->authorize('view', $shipment);

        $latestLink = $shipment->trackingLinks()->latest()->first();
        $stops = $shipment->stops()->orderBy('sequence')->get();
        $subscriptions = $shipment->notificationSubscriptions()->latest()->get();
        $logs = $shipment->notificationLogs()->latest()->limit(30)->get();

        return $this->successResponse([
            'tracking_link' => $latestLink ? (new ShipmentTrackingLinkResource($latestLink))->resolve() : null,
            'stops' => ShipmentStopResource::collection($stops)->resolve(),
            'subscriptions' => ShipmentNotificationSubscriptionResource::collection($subscriptions)->resolve(),
            'notification_logs' => ShipmentNotificationLogResource::collection($logs)->resolve(),
        ]);
    }

    public function createOrRotateLink(Request $request, Shipment $shipment): JsonResponse
    {
        $this->authorize('update', $shipment);

        $validated = $request->validate([
            'rotate' => ['sometimes', 'boolean'],
            'expires_in_days' => ['nullable', 'integer', 'min:1', 'max:365'],
            'allow_documents' => ['sometimes', 'boolean'],
        ]);

        $shouldRotate = (bool) ($validated['rotate'] ?? false);
        $expiresInDays = isset($validated['expires_in_days']) ? (int) $validated['expires_in_days'] : null;
        $allowDocuments = (bool) ($validated['allow_documents'] ?? true);

        $link = $shouldRotate
            ? $this->publicTrackingService->rotateLink($shipment, $request->user(), $expiresInDays, $allowDocuments)
            : $this->publicTrackingService->ensureActiveLink($shipment, $request->user(), $expiresInDays, $allowDocuments);

        return $this->createdResponse(new ShipmentTrackingLinkResource($link));
    }

    public function updateLink(Request $request, Shipment $shipment): JsonResponse
    {
        $this->authorize('update', $shipment);

        $validated = $request->validate([
            'is_active' => ['sometimes', 'boolean'],
            'allow_documents' => ['sometimes', 'boolean'],
            'expires_at' => ['nullable', 'date'],
            'expires_in_days' => ['nullable', 'integer', 'min:0', 'max:365'],
        ]);

        $link = $this->publicTrackingService->updateLink($shipment, $validated);

        return $this->successResponse(new ShipmentTrackingLinkResource($link));
    }

    public function revokeLink(Shipment $shipment): JsonResponse
    {
        $this->authorize('update', $shipment);

        $this->publicTrackingService->revokeLink($shipment);

        return $this->noContentResponse();
    }

    public function stopsIndex(Shipment $shipment): JsonResponse
    {
        $this->authorize('view', $shipment);

        return $this->successResponse(
            ShipmentStopResource::collection($shipment->stops()->orderBy('sequence')->get())
        );
    }

    public function stopsStore(StoreShipmentStopRequest $request, Shipment $shipment): JsonResponse
    {
        $this->authorize('update', $shipment);

        $data = $request->validated();
        $nextSequence = isset($data['sequence'])
            ? (int) $data['sequence']
            : ((int) $shipment->stops()->max('sequence') + 1);

        $stop = $shipment->stops()->create([
            'sequence' => $nextSequence,
            'type' => $data['type'],
            'location_id' => $data['location_id'] ?? null,
            'name' => $data['name'],
            'address' => $data['address'] ?? null,
            'city' => $data['city'] ?? null,
            'country' => $data['country'] ?? null,
            'lat' => $data['lat'] ?? null,
            'lng' => $data['lng'] ?? null,
            'status' => $data['status'] ?? 'pending',
            'planned_arrival_at' => $data['planned_arrival_at'] ?? null,
            'planned_departure_at' => $data['planned_departure_at'] ?? null,
            'actual_arrival_at' => $data['actual_arrival_at'] ?? null,
            'actual_departure_at' => $data['actual_departure_at'] ?? null,
            'notes' => $data['notes'] ?? null,
        ]);

        return $this->createdResponse(new ShipmentStopResource($stop));
    }

    public function stopsUpdate(
        UpdateShipmentStopRequest $request,
        Shipment $shipment,
        ShipmentStop $stop,
    ): JsonResponse {
        $this->authorize('updateStatus', $shipment);
        abort_if($stop->shipment_id !== $shipment->id, 404);

        $previousStopStatus = $stop->status;
        $data = $request->validated();

        if (isset($data['status'])) {
            if ($data['status'] === 'arrived' && ! isset($data['actual_arrival_at']) && $stop->actual_arrival_at === null) {
                $data['actual_arrival_at'] = now();
            }
            if ($data['status'] === 'completed') {
                if (! isset($data['actual_arrival_at']) && $stop->actual_arrival_at === null) {
                    $data['actual_arrival_at'] = now();
                }
                if (! isset($data['actual_departure_at']) && $stop->actual_departure_at === null) {
                    $data['actual_departure_at'] = now();
                }
            }
        }

        $stop->update($data);
        $stop->refresh();

        // Trigger milestone alerts when a stop explicitly enters delayed/completed milestone state
        if ($previousStopStatus !== $stop->status) {
            $shipmentStatus = $shipment->status instanceof ShipmentStatus
                ? $shipment->status->value
                : (string) $shipment->status;

            if ($stop->status === 'delayed') {
                $this->notificationService->dispatchMilestone(
                    $shipment,
                    'delay',
                    $stop->notes ?: "Delay reported at stop: {$stop->name}",
                );
            } elseif ($stop->status === 'completed' && $stop->type === 'pickup' && $shipmentStatus !== ShipmentStatus::InTransit->value) {
                $this->notificationService->dispatchMilestone(
                    $shipment,
                    'pickup',
                    $stop->notes ?: "Pickup completed at {$stop->name}",
                );
            } elseif ($stop->status === 'completed' && $stop->type === 'delivery' && $shipmentStatus !== ShipmentStatus::Delivered->value) {
                $this->notificationService->dispatchMilestone(
                    $shipment,
                    'delivery',
                    $stop->notes ?: "Delivery completed at {$stop->name}",
                );
            }
        }

        return $this->successResponse(new ShipmentStopResource($stop));
    }

    public function stopsDestroy(Shipment $shipment, ShipmentStop $stop): JsonResponse
    {
        $this->authorize('update', $shipment);
        abort_if($stop->shipment_id !== $shipment->id, 404);

        $stop->delete();

        return $this->noContentResponse();
    }

    public function notificationsIndex(Shipment $shipment): JsonResponse
    {
        $this->authorize('view', $shipment);

        return $this->successResponse([
            'subscriptions' => ShipmentNotificationSubscriptionResource::collection(
                $shipment->notificationSubscriptions()->latest()->get()
            )->resolve(),
            'logs' => ShipmentNotificationLogResource::collection(
                $shipment->notificationLogs()->latest()->limit(30)->get()
            )->resolve(),
        ]);
    }

    public function notificationsStore(
        StoreShipmentNotificationSubscriptionRequest $request,
        Shipment $shipment,
    ): JsonResponse {
        $this->authorize('update', $shipment);

        $data = $request->validated();
        $channel = $data['channel'];
        $recipient = trim((string) $data['recipient']);
        if ($channel === 'email') {
            $recipient = strtolower($recipient);
        }

        $subscription = ShipmentNotificationSubscription::updateOrCreate(
            [
                'shipment_id' => $shipment->id,
                'channel' => $channel,
                'recipient' => $recipient,
            ],
            [
                'recipient_name' => $data['recipient_name'] ?? null,
                'webhook_secret' => $channel === 'webhook' ? ($data['webhook_secret'] ?? null) : null,
                'events' => array_values(array_unique($data['events'])),
                'enabled' => (bool) ($data['enabled'] ?? true),
                'created_by' => $request->user()->id,
            ]
        );

        return $this->createdResponse(new ShipmentNotificationSubscriptionResource($subscription));
    }

    public function notificationsUpdate(
        UpdateShipmentNotificationSubscriptionRequest $request,
        Shipment $shipment,
        ShipmentNotificationSubscription $subscription,
    ): JsonResponse {
        $this->authorize('update', $shipment);
        abort_if($subscription->shipment_id !== $shipment->id, 404);

        $data = $request->validated();
        if (isset($data['events'])) {
            $data['events'] = array_values(array_unique($data['events']));
        }
        if (array_key_exists('webhook_secret', $data) && $data['webhook_secret'] === '') {
            $data['webhook_secret'] = null;
        }

        $subscription->update($data);

        return $this->successResponse(new ShipmentNotificationSubscriptionResource($subscription->fresh()));
    }

    public function notificationsDestroy(
        Shipment $shipment,
        ShipmentNotificationSubscription $subscription,
    ): JsonResponse {
        $this->authorize('update', $shipment);
        abort_if($subscription->shipment_id !== $shipment->id, 404);

        $subscription->delete();

        return $this->noContentResponse();
    }

    public function notificationsTest(
        Shipment $shipment,
        ShipmentNotificationSubscription $subscription,
    ): JsonResponse {
        $this->authorize('update', $shipment);
        abort_if($subscription->shipment_id !== $shipment->id, 404);

        $log = $this->notificationService->sendTest($subscription);

        return $this->successResponse(new ShipmentNotificationLogResource($log));
    }
}
