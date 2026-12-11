<?php

namespace App\Services;

use App\Jobs\SendShipmentNotificationJob;
use App\Models\Shipment;
use App\Models\ShipmentNotificationLog;
use App\Models\ShipmentNotificationSubscription;

class CustomerNotificationService
{
    public function __construct(
        private readonly PublicTrackingService $publicTrackingService,
    ) {}

    /**
     * Queue automated customer notifications (email, SMS, webhook) for a shipment milestone.
     *
     * @return int Number of notifications queued
     */
    public function dispatchMilestone(Shipment $shipment, string $milestone, ?string $note = null): int
    {
        if (! in_array($milestone, ShipmentNotificationSubscription::EVENTS, true)) {
            return 0;
        }

        $subscriptions = $shipment->notificationSubscriptions()
            ->where('enabled', true)
            ->get()
            ->filter(fn (ShipmentNotificationSubscription $sub) => $sub->subscribesTo($milestone));

        if ($subscriptions->isEmpty()) {
            return 0;
        }

        $link = $this->publicTrackingService->ensureActiveLink($shipment);
        $payload = $this->buildPayload($shipment, $link->shareUrl(), $link->token, $milestone, $note);

        $queued = 0;
        foreach ($subscriptions as $subscription) {
            $log = ShipmentNotificationLog::create([
                'shipment_id' => $shipment->id,
                'subscription_id' => $subscription->id,
                'event' => $milestone,
                'channel' => $subscription->channel,
                'recipient' => $subscription->recipient,
                'status' => 'queued',
                'payload' => $payload,
            ]);

            SendShipmentNotificationJob::dispatch($log->id);
            $queued++;
        }

        return $queued;
    }

    /**
     * Trigger an immediate test notification for a specific subscription.
     */
    public function sendTest(ShipmentNotificationSubscription $subscription): ShipmentNotificationLog
    {
        $shipment = $subscription->shipment()->with([
            'origin',
            'destination',
            'vehicle.latestPosition',
            'proofOfDelivery',
        ])->firstOrFail();

        $link = $this->publicTrackingService->ensureActiveLink($shipment);
        $payload = $this->buildPayload(
            shipment: $shipment,
            trackingUrl: $link->shareUrl(),
            token: $link->token,
            milestone: 'test',
            note: 'Verification test notification triggered by dispatch operations.',
        );

        $log = ShipmentNotificationLog::create([
            'shipment_id' => $shipment->id,
            'subscription_id' => $subscription->id,
            'event' => 'test',
            'channel' => $subscription->channel,
            'recipient' => $subscription->recipient,
            'status' => 'queued',
            'payload' => $payload,
        ]);

        SendShipmentNotificationJob::dispatchSync($log->id);

        return $log->fresh();
    }

    /**
     * @return array<string, mixed>
     */
    public function buildPayload(
        Shipment $shipment,
        string $trackingUrl,
        string $token,
        string $milestone,
        ?string $note = null,
    ): array {
        $shipment->loadMissing(['origin', 'destination', 'vehicle.latestPosition', 'proofOfDelivery']);
        $pos = $shipment->vehicle?->latestPosition;

        return [
            'event' => "shipment.{$milestone}",
            'milestone' => $milestone,
            'occurred_at' => now()->toIso8601String(),
            'note' => $note,
            'tracking_url' => $trackingUrl,
            'shipment' => [
                'public_id' => $shipment->public_id,
                'reference' => $shipment->reference,
                'customer_name' => $shipment->customer_name,
                'status' => $shipment->status?->value ?? (string) $shipment->status,
                'progress_percent' => $shipment->progress_percent,
                'origin' => $shipment->origin ? [
                    'name' => $shipment->origin->name,
                    'city' => $shipment->origin->city,
                    'country' => $shipment->origin->country,
                ] : null,
                'destination' => $shipment->destination ? [
                    'name' => $shipment->destination->name,
                    'city' => $shipment->destination->city,
                    'country' => $shipment->destination->country,
                ] : null,
                'scheduled_start' => $shipment->scheduled_start?->toIso8601String(),
                'scheduled_end' => $shipment->scheduled_end?->toIso8601String(),
                'actual_start' => $shipment->actual_start?->toIso8601String(),
                'actual_end' => $shipment->actual_end?->toIso8601String(),
                'live_location' => $pos ? [
                    'lat' => (float) $pos->lat,
                    'lng' => (float) $pos->lng,
                    'speed_kmh' => (float) $pos->speed,
                    'recorded_at' => $pos->recorded_at?->toIso8601String(),
                ] : null,
                'proof_of_delivery' => $shipment->proofOfDelivery ? [
                    'signed_by' => $shipment->proofOfDelivery->signed_by,
                    'delivered_at' => $shipment->proofOfDelivery->delivered_at?->toIso8601String(),
                ] : null,
            ],
            'documents' => [
                'bol_pdf_url' => route('api.v1.public.track.documents.bol', ['token' => $token]),
                'pod_pdf_url' => $shipment->proofOfDelivery
                    ? route('api.v1.public.track.documents.pod', ['token' => $token])
                    : null,
            ],
        ];
    }
}
