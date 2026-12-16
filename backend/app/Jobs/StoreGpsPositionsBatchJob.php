<?php

namespace App\Jobs;

use App\Models\GpsPosition;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

/**
 * Persists batched GPS breadcrumb telemetry into the InnoDB gps_positions table
 * via the database queue driver (no Redis required).
 */
class StoreGpsPositionsBatchJob implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $tries = 3;

    /**
     * @param  array<int, array{
     *     vehicle_id: int,
     *     lat: float,
     *     lng: float,
     *     speed: float,
     *     heading: float,
     *     fuel_level_pct: float|null,
     *     engine_temp_c: float|null,
     *     battery_volts: float|null,
     *     tire_pressure_psi: float|null,
     *     recorded_at: string,
     *     created_at: string,
     *     updated_at: string
     * }>  $rows
     */
    public function __construct(
        public readonly array $rows,
    ) {}

    public function handle(): void
    {
        if ($this->rows === []) {
            return;
        }

        foreach (array_chunk($this->rows, 500) as $chunk) {
            GpsPosition::insert($chunk);
        }
    }
}
