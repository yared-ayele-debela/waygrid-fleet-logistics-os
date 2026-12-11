<?php

use App\Models\Bay;
use App\Models\Depot;
use App\Models\Driver;
use App\Models\FreightUnit;
use App\Models\FuelLog;
use App\Models\GpsPosition;
use App\Models\LoadPlan;
use App\Models\Shipment;
use App\Models\Vehicle;
use App\Models\VehicleLatestPosition;
use App\Models\WorkOrder;
use Database\Seeders\DatabaseSeeder;

it('seeds complete EU and US Haulora datasets with expected record counts', function (): void {
    $this->seed(DatabaseSeeder::class);

    expect(Depot::count())->toBe(6)
        ->and(Vehicle::count())->toBe(30)
        ->and(Driver::count())->toBe(20)
        ->and(Shipment::count())->toBe(100)
        ->and(FreightUnit::count())->toBe(300)
        ->and(Bay::count())->toBeGreaterThanOrEqual(35)
        ->and(LoadPlan::count())->toBe(8)
        ->and(GpsPosition::count())->toBe(300)
        ->and(VehicleLatestPosition::count())->toBe(30)
        ->and(FuelLog::count())->toBe(60)
        ->and(WorkOrder::count())->toBe(18);

    $routeCodes = FreightUnit::query()->distinct()->pluck('route_code')->all();
    expect($routeCodes)->toContain(
        'NYK-LDN',
        'CHI-DAL',
        'LAX-SEA',
        'MIA-ATL',
        'DEN-PHX',
        'SLO_MADRID',
        'SLO_BERLIN',
    );
});
