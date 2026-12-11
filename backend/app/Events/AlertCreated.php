<?php

namespace App\Events;

use App\Models\Alert;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class AlertCreated implements ShouldBroadcast
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(
        public readonly Alert $alert,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('alerts.feed'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'AlertCreated';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'id' => $this->alert->id,
            'public_id' => $this->alert->public_id,
            'type' => $this->alert->type,
            'severity' => $this->alert->severity?->value ?? $this->alert->severity,
            'vehicle_id' => $this->alert->vehicle_id,
            'shipment_id' => $this->alert->shipment_id,
            'driver_id' => $this->alert->driver_id,
            'message' => $this->alert->message,
            'created_at' => $this->alert->created_at?->toIso8601String(),
        ];
    }
}
