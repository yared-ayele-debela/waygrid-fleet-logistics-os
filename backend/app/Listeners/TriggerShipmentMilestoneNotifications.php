<?php

namespace App\Listeners;

use App\Enums\ShipmentStatus;
use App\Events\ShipmentStatusChanged;
use App\Services\CustomerNotificationService;
use App\Services\PublicTrackingService;

class TriggerShipmentMilestoneNotifications
{
    public function __construct(
        private readonly CustomerNotificationService $notificationService,
        private readonly PublicTrackingService $publicTrackingService,
    ) {}

    public function handle(ShipmentStatusChanged $event): void
    {
        $shipment = $event->shipment;

        // Keep stop progress synchronized with shipment lifecycle transitions
        $this->publicTrackingService->syncStopsForShipmentStatus($shipment, $event->newStatus);

        $milestone = $this->resolveMilestone($event->previousStatus, $event->newStatus);
        if ($milestone === null) {
            return;
        }

        $this->notificationService->dispatchMilestone($shipment, $milestone);
    }

    private function resolveMilestone(string $previousStatus, string $newStatus): ?string
    {
        if ($previousStatus === $newStatus) {
            return null;
        }

        return match ($newStatus) {
            ShipmentStatus::InTransit->value => in_array($previousStatus, [
                ShipmentStatus::Queued->value,
                ShipmentStatus::Scheduled->value,
                ShipmentStatus::Loading->value,
            ], true) ? 'pickup' : null,
            ShipmentStatus::Delayed->value => 'delay',
            ShipmentStatus::Delivered->value => 'delivery',
            default => null,
        };
    }
}
