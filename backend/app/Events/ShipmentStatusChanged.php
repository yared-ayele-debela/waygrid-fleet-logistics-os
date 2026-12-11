<?php

namespace App\Events;

use App\Models\Shipment;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class ShipmentStatusChanged implements ShouldBroadcast
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(
        public readonly Shipment $shipment,
        public readonly string $previousStatus,
        public readonly string $newStatus,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('shipments.'.$this->shipment->public_id),
            new PrivateChannel('dispatch.board'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'ShipmentStatusChanged';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'shipment_id' => $this->shipment->id,
            'public_id' => $this->shipment->public_id,
            'reference' => $this->shipment->reference,
            'previous_status' => $this->previousStatus,
            'status' => $this->newStatus,
            'progress_percent' => $this->shipment->progress_percent,
            'updated_at' => now()->toIso8601String(),
        ];
    }
}
