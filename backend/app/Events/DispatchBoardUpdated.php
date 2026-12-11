<?php

namespace App\Events;

use App\Models\DispatchAssignment;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class DispatchBoardUpdated implements ShouldBroadcast
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(
        public readonly DispatchAssignment $assignment,
        public readonly string $action,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('dispatch.board'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'DispatchBoardUpdated';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'action' => $this->action,
            'dispatch_id' => $this->assignment->id,
            'public_id' => $this->assignment->public_id,
            'shipment_id' => $this->assignment->shipment_id,
            'driver_id' => $this->assignment->driver_id,
            'vehicle_id' => $this->assignment->vehicle_id,
            'status' => $this->assignment->status?->value ?? $this->assignment->status,
            'sent_to_driver_at' => $this->assignment->sent_to_driver_at?->toIso8601String(),
            'updated_at' => now()->toIso8601String(),
        ];
    }
}
