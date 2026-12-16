<?php

use App\Models\Alert;
use App\Models\Bay;
use App\Models\Depot;
use App\Models\Driver;
use App\Models\FreightUnit;
use App\Models\FuelLog;
use App\Models\Geofence;
use App\Models\GpsPosition;
use App\Models\Integration;
use App\Models\LoadPlan;
use App\Models\Shipment;
use App\Models\Vehicle;
use App\Models\VehicleLatestPosition;
use App\Models\WorkOrder;
use Database\Seeders\DatabaseSeeder;

it('seeds complete EU and US Haulora datasets with expected record counts', function (): void {
    $this->seed(DatabaseSeeder::class);

    expect(Depot::count())->toBe(10)
        ->and(Geofence::count())->toBe(14)
        ->and(Vehicle::count())->toBe(50)
        ->and(Driver::count())->toBe(40)
        ->and(Shipment::count())->toBe(180)
        ->and(FreightUnit::count())->toBe(540)
        ->and(Bay::count())->toBeGreaterThanOrEqual(35)
        ->and(LoadPlan::count())->toBe(16)
        ->and(GpsPosition::count())->toBe(500)
        ->and(VehicleLatestPosition::count())->toBe(50)
        ->and(FuelLog::count())->toBe(120)
        ->and(WorkOrder::count())->toBe(36)
        ->and(Alert::count())->toBe(14)
        ->and(Integration::count())->toBe(5);

    $routeCodes = FreightUnit::query()->distinct()->pluck('route_code')->all();
    expect($routeCodes)->toContain(
        'NYK-LDN',
        'CHI-DAL',
        'LAX-SEA',
        'MIA-ATL',
        'DEN-PHX',
        'SLO_MADRID',
        'SLO_BERLIN',
        'RTM-MIL',
        'HAM-PAR',
        'ANT-WAR',
        'NYC-CHI',
        'DAL-LAX',
    );
});
