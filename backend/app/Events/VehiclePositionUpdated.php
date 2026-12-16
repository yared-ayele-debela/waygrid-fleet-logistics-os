<?php

namespace App\Events;

use App\Models\Vehicle;
use App\Models\VehicleLatestPosition;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class VehiclePositionUpdated implements ShouldBroadcast
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(
        public readonly Vehicle $vehicle,
        public readonly VehicleLatestPosition $position,
        public readonly ?int $shipmentProgressPercent = null,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('fleet.tracking'),
            new PrivateChannel('vehicles.'.$this->vehicle->public_id),
        ];
    }

    public function broadcastAs(): string
    {
        return 'VehiclePositionUpdated';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'vehicle_id' => $this->vehicle->id,
            'public_id' => $this->vehicle->public_id,
            'plate' => $this->vehicle->plate,
            'lat' => $this->position->lat,
            'lng' => $this->position->lng,
            'speed' => $this->position->speed,
            'heading' => $this->position->heading,
            'fuel_level_pct' => $this->position->fuel_level_pct,
            'engine_temp_c' => $this->position->engine_temp_c,
            'battery_volts' => $this->position->battery_volts,
            'tire_pressure_psi' => $this->position->tire_pressure_psi,
            'recorded_at' => $this->position->recorded_at?->toIso8601String(),
            'shipment_progress_percent' => $this->shipmentProgressPercent,
        ];
    }
}
