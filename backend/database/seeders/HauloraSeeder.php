<?php

namespace Database\Seeders;

use App\Enums\AlertSeverity;
use App\Enums\DispatchStatus;
use App\Enums\LoadPlanStatus;
use App\Enums\ShipmentStatus;
use App\Enums\UserRole;
use App\Enums\VehicleStatus;
use App\Enums\WorkOrderStatus;
use App\Models\Alert;
use App\Models\Bay;
use App\Models\BayLayout;
use App\Models\CompanySetting;
use App\Models\Depot;
use App\Models\DispatchAssignment;
use App\Models\Driver;
use App\Models\DriverViolation;
use App\Models\FreightUnit;
use App\Models\FuelLog;
use App\Models\Geofence;
use App\Models\GpsPosition;
use App\Models\LoadPlan;
use App\Models\LoadPlanAssignment;
use App\Models\Location;
use App\Models\MaintenanceSchedule;
use App\Models\NotificationRule;
use App\Models\ProofOfDelivery;
use App\Models\Shipment;
use App\Models\ShipmentNotificationSubscription;
use App\Models\ShipmentStop;
use App\Models\ShipmentTrackingLink;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleDocument;
use App\Models\VehicleLatestPosition;
use App\Models\WorkOrder;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class HauloraSeeder extends Seeder
{
    public function run(): void
    {
        $password = Hash::make('password');

        // 1. Core staff users
        $admin = User::firstOrCreate(
            ['email' => 'admin@haulora.io'],
            ['name' => 'Elena Rostova', 'password' => $password, 'role' => UserRole::Admin->value, 'locale' => 'en']
        );
        $admin->syncRoles([UserRole::Admin->value]);

        $fleetManager = User::firstOrCreate(
            ['email' => 'fleet@haulora.io'],
            ['name' => 'Henrik Lindqvist', 'password' => $password, 'role' => UserRole::FleetManager->value, 'locale' => 'en']
        );
        $fleetManager->syncRoles([UserRole::FleetManager->value]);

        $dispatcher = User::firstOrCreate(
            ['email' => 'dispatcher@haulora.io'],
            ['name' => 'Maya Patel', 'password' => $password, 'role' => UserRole::Dispatcher->value, 'locale' => 'en']
        );
        $dispatcher->syncRoles([UserRole::Dispatcher->value]);

        // 2. Company settings & notification rules
        CompanySetting::firstOrCreate(
            ['company_name' => 'Haulora Logistics Group'],
            [
                'legal_entity' => 'Haulora International Freight B.V. / Inc.',
                'tax_id' => 'NL862910442B01',
                'hq_address' => 'Maasvlakte Plaza 12, 3199 DB Rotterdam, Netherlands',
                'timezone' => 'UTC',
                'currency' => 'USD',
                'distance_unit' => 'km',
                'weight_unit' => 'kg',
                'integrations' => [
                    'samsara_eld' => true,
                    'sap_tm' => true,
                    'wex_fuel_cards' => true,
                    'customs_edi' => false,
                    'slack_webhooks' => false,
                ],
            ]
        );

        foreach (['shipment.delayed', 'document.expiring', 'license.expiring', 'fuel.anomaly', 'maintenance.due'] as $event) {
            NotificationRule::firstOrCreate([
                'user_id' => $admin->id,
                'event' => $event,
                'channel' => 'in_app',
            ], ['enabled' => true]);
            NotificationRule::firstOrCreate([
                'user_id' => $dispatcher->id,
                'event' => $event,
                'channel' => 'email',
            ], ['enabled' => true]);
        }

        // 3. Depots & Geofences
        $depotSeeds = [
            ['name' => 'Rotterdam Europort Hub', 'code' => 'RTM-01', 'address' => 'Maasvlakte Plaza 12', 'city' => 'Rotterdam', 'country' => 'Netherlands', 'region' => 'EU', 'lat' => 51.9244, 'lng' => 4.4777, 'capacity_trucks' => 24],
            ['name' => 'Hamburg Elbe Terminal', 'code' => 'HAM-02', 'address' => 'Altenwerder Damm 88', 'city' => 'Hamburg', 'country' => 'Germany', 'region' => 'EU', 'lat' => 53.5511, 'lng' => 9.9937, 'capacity_trucks' => 20],
            ['name' => 'Ljubljana Adria Cross-Dock', 'code' => 'SLO-03', 'address' => 'Letaliska Cesta 32', 'city' => 'Ljubljana', 'country' => 'Slovenia', 'region' => 'EU', 'lat' => 46.0569, 'lng' => 14.5058, 'capacity_trucks' => 18],
            ['name' => 'Chicago Midwest Cross-Dock', 'code' => 'CHI-01', 'address' => '4200 S Pulaski Rd', 'city' => 'Chicago', 'country' => 'United States', 'region' => 'US', 'lat' => 41.8781, 'lng' => -87.6298, 'capacity_trucks' => 28],
            ['name' => 'Dallas Southern Freight Yard', 'code' => 'DAL-02', 'address' => '8100 Intermodal Pkwy', 'city' => 'Dallas', 'country' => 'United States', 'region' => 'US', 'lat' => 32.7767, 'lng' => -96.7970, 'capacity_trucks' => 22],
            ['name' => 'Atlanta Southeast Logistics Park', 'code' => 'ATL-03', 'address' => '2900 Forest Pkwy', 'city' => 'Atlanta', 'country' => 'United States', 'region' => 'US', 'lat' => 33.7490, 'lng' => -84.3880, 'capacity_trucks' => 20],
        ];

        $depots = collect($depotSeeds)->map(function (array $seed): Depot {
            $depot = Depot::create($seed);

            Geofence::create([
                'name' => $depot->name.' Geofence',
                'type' => 'depot',
                'center_lat' => $depot->lat,
                'center_lng' => $depot->lng,
                'radius_m' => 25000,
                'color' => $depot->region === 'EU' ? '#7C3AED' : '#84CC16',
            ]);

            return $depot;
        });

        // 4. Bay Layouts (A1..C5 = 3x5, A1..B6 = 2x6, A1..B4 = 2x4)
        $layout3x5 = $this->createLayout('Heavy Semi-Trailer 15-Bay (A1–C5)', 3, 5, 2200);
        $layout2x6 = $this->createLayout('Long-Haul Curtain-Sider 12-Bay (A1–B6)', 2, 6, 2400);
        $layout2x4 = $this->createLayout('Regional Box Truck 8-Bay (A1–B4)', 2, 4, 1800);
        $layouts = [$layout3x5, $layout2x6, $layout2x4];

        // 5. 20 Drivers (including driver@haulora.io as Driver #1)
        $driverNames = [
            'Lucas Meyer', 'Sander Bakker', 'Anja Hoffmann', 'Tobias Richter', 'Marek Kowalski',
            'Claire Dubois', 'Matteo Conti', 'Pieter Vermeer', 'Stefan Novak', 'Elena Popescu',
            'Marcus Vance', 'Derrick Holloway', 'Sofia Ramirez', 'Caleb Dawson', 'Jordan Brooks',
            'Tanya Kowalczyk', 'Anthony Russo', 'Nadia Okafor', 'Logan McAllister', 'Grace Chen',
        ];

        $drivers = collect($driverNames)->map(function (string $name, int $idx) use ($depots, $password): Driver {
            $email = $idx === 0
                ? 'driver@haulora.io'
                : strtolower(str_replace(' ', '.', $name)).'@haulora.io';

            $user = User::firstOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => $password,
                    'role' => UserRole::Driver->value,
                    'locale' => $idx < 10 ? 'de' : 'en',
                ]
            );
            $user->syncRoles([UserRole::Driver->value]);

            $depot = $depots[$idx % $depots->count()];
            $expiryDays = match ($idx) {
                3 => -6,     // expired license for testing conflict detection & alerts
                1, 10 => 14, // expiring within 30 days
                default => 180 + ($idx * 17),
            };

            $driver = Driver::create([
                'user_id' => $user->id,
                'depot_id' => $depot->id,
                'license_number' => sprintf('%s-%02d-%06d', $depot->region, $idx + 1, 481200 + $idx * 137),
                'license_class' => $depot->region === 'EU' ? 'CE' : 'CDL-A',
                'license_expires_at' => now()->addDays($expiryDays)->toDateString(),
                'phone' => $depot->region === 'EU'
                    ? '+31 6 4100 '.str_pad((string) (1000 + $idx * 37), 4, '0', STR_PAD_LEFT)
                    : '+1 312 555 '.str_pad((string) (1100 + $idx * 41), 4, '0', STR_PAD_LEFT),
                'status' => match (true) {
                    $idx === 3 => 'off_duty',
                    $idx % 4 === 0 => 'available',
                    $idx % 3 === 0 => 'on_duty',
                    default => 'driving',
                },
                'performance_score' => $idx === 3 ? 81 : min(99, 86 + ($idx % 14)),
                'hours_this_week' => $idx === 14 ? 58.5 : round(18 + (($idx * 3.7) % 34), 1),
            ]);

            if ($idx % 3 === 1) {
                DriverViolation::create([
                    'driver_id' => $driver->id,
                    'type' => $idx === 3 ? 'HOS Exceeded' : 'Harsh Braking',
                    'severity' => $idx === 3 ? 'high' : 'low',
                    'description' => $idx === 3
                        ? 'Exceeded continuous driving limit during highway congestion.'
                        : 'Sudden deceleration event logged near terminal ramp.',
                    'occurred_at' => now()->subDays(5 + $idx),
                    'resolved_at' => $idx === 3 ? null : now()->subDays(2),
                ]);
            }

            return $driver;
        });

        // 6. 30 Vehicles across EU & US depots
        $makesModels = [
            ['Volvo', 'FH16 Aero 750', 'Semi-Truck', 26000, 33, 'diesel'],
            ['Scania', 'R500 Super', 'Refrigerated', 24000, 30, 'diesel'],
            ['Mercedes-Benz', 'Actros L 1853', 'Semi-Truck', 26000, 33, 'diesel'],
            ['DAF', 'XG+ 530', 'Box Truck', 14500, 20, 'diesel'],
            ['MAN', 'TGX 18.510', 'Semi-Truck', 25500, 32, 'lng'],
            ['Freightliner', 'Cascadia 126', 'Semi-Truck', 27000, 34, 'diesel'],
            ['Kenworth', 'T680 Next Gen', 'Refrigerated', 25000, 30, 'diesel'],
            ['Peterbilt', '579 UltraLoft', 'Semi-Truck', 27000, 34, 'diesel'],
            ['Volvo', 'FM Electric', 'Box Truck', 13500, 18, 'electric'],
            ['Mercedes-Benz', 'eActros 600', 'Semi-Truck', 22000, 28, 'electric'],
        ];

        $vehicleStatuses = [
            VehicleStatus::InTransit->value,
            VehicleStatus::InTransit->value,
            VehicleStatus::Available->value,
            VehicleStatus::Loading->value,
            VehicleStatus::Available->value,
            VehicleStatus::Maintenance->value,
            VehicleStatus::InTransit->value,
            VehicleStatus::Available->value,
            VehicleStatus::Offline->value,
            VehicleStatus::InTransit->value,
        ];

        $vehicles = collect(range(1, 30))->map(function (int $num) use ($depots, $drivers, $layouts, $makesModels, $vehicleStatuses): Vehicle {
            $idx = $num - 1;
            $depot = $depots[$idx % $depots->count()];
            [$make, $model, $type, $capacity, $pallets, $fuel] = $makesModels[$idx % count($makesModels)];
            $driver = $idx < $drivers->count() ? $drivers[$idx] : null;
            $layout = $type === 'Box Truck' ? $layouts[2] : ($idx % 2 === 0 ? $layouts[0] : $layouts[1]);
            $prefix = $depot->region === 'EU' ? ['NL', 'DE', 'SI'][$idx % 3] : ['US-IL', 'US-TX', 'US-GA'][$idx % 3];

            $vehicle = Vehicle::create([
                'plate' => sprintf('%s-%03d-HL', $prefix, 100 + $num),
                'make' => $make,
                'model' => $model,
                'type' => $type,
                'capacity_kg' => $capacity,
                'pallet_capacity' => $pallets,
                'bay_layout_id' => $layout->id,
                'status' => $vehicleStatuses[$idx % count($vehicleStatuses)],
                'depot_id' => $depot->id,
                'odometer_km' => 45000 + ($idx * 9400),
                'current_driver_id' => $driver?->id,
                'vin' => sprintf('HL2025%s%09d', $depot->region, 104820000 + $num * 7919),
                'year' => 2022 + ($idx % 5),
                'fuel_type' => $fuel,
            ]);

            // Vehicle Documents (3 per vehicle, some expiring soon)
            VehicleDocument::create([
                'vehicle_id' => $vehicle->id,
                'type' => 'Registration',
                'name' => 'Commercial Registration Certificate',
                'file_path' => "documents/vehicles/{$vehicle->plate}_registration.pdf",
                'expires_at' => now()->addDays(240 + $idx)->toDateString(),
            ]);
            VehicleDocument::create([
                'vehicle_id' => $vehicle->id,
                'type' => 'Insurance',
                'name' => 'Cargo & Fleet Liability Policy',
                'file_path' => "documents/vehicles/{$vehicle->plate}_insurance.pdf",
                'expires_at' => now()->addDays($idx % 6 === 0 ? 12 : 160)->toDateString(),
            ]);
            VehicleDocument::create([
                'vehicle_id' => $vehicle->id,
                'type' => 'Inspection',
                'name' => 'Annual DOT / TUV Safety Inspection',
                'file_path' => "documents/vehicles/{$vehicle->plate}_inspection.pdf",
                'expires_at' => now()->addDays($idx % 9 === 0 ? -3 : 110)->toDateString(),
            ]);

            // Maintenance Schedule
            MaintenanceSchedule::create([
                'vehicle_id' => $vehicle->id,
                'type' => 'Preventive B-Service',
                'interval_km' => 30000,
                'interval_days' => 180,
                'last_done_at' => now()->subDays(120 + ($idx % 70)),
                'last_done_odometer_km' => max(0, $vehicle->odometer_km - 26500),
                'next_due_at' => now()->addDays($idx % 5 === 0 ? 5 : 45),
                'next_due_km' => $vehicle->odometer_km + ($idx % 5 === 0 ? -300 : 3500),
            ]);

            return $vehicle;
        });

        // 7. Corridors & Locations (exact route codes requested)
        $corridors = [
            ['code' => 'NYK-LDN', 'region' => 'US', 'prefix' => 'USA', 'km' => 940, 'o' => ['New York Port Terminal', '1210 Corbin St', 'New York', 'US', 40.7128, -74.0060], 'd' => ['London Gateway Distribution', 'Stanford-le-Hope SS17', 'London', 'GB', 51.5074, -0.1278]],
            ['code' => 'CHI-DAL', 'region' => 'US', 'prefix' => 'USA', 'km' => 1485, 'o' => ['Chicago Midwest Hub', '4200 S Pulaski Rd', 'Chicago', 'US', 41.8781, -87.6298], 'd' => ['Dallas Intermodal Yard', '8100 Intermodal Pkwy', 'Dallas', 'US', 32.7767, -96.7970]],
            ['code' => 'LAX-SEA', 'region' => 'US', 'prefix' => 'USA', 'km' => 1830, 'o' => ['Los Angeles Freight Port', '1750 E Lomita Blvd', 'Los Angeles', 'US', 34.0522, -118.2437], 'd' => ['Seattle Pacific Depot', '3400 E Marginal Way S', 'Seattle', 'US', 47.6062, -122.3321]],
            ['code' => 'MIA-ATL', 'region' => 'US', 'prefix' => 'USA', 'km' => 1068, 'o' => ['Miami Cargo Gateway', '9400 NW 104th St', 'Miami', 'US', 25.7617, -80.1918], 'd' => ['Atlanta Logistics Park', '2900 Forest Pkwy', 'Atlanta', 'US', 33.7490, -84.3880]],
            ['code' => 'DEN-PHX', 'region' => 'US', 'prefix' => 'USA', 'km' => 1325, 'o' => ['Denver Front Range Hub', '5100 Havana St', 'Denver', 'US', 39.7392, -104.9903], 'd' => ['Phoenix Southwest Depot', '6200 W Buckeye Rd', 'Phoenix', 'US', 33.4484, -112.0740]],
            ['code' => 'SLO_MADRID', 'region' => 'EU', 'prefix' => 'EUR', 'km' => 1915, 'o' => ['Ljubljana Adria Terminal', 'Letaliska Cesta 32', 'Ljubljana', 'SI', 46.0569, 14.5058], 'd' => ['Madrid Coslada Dry Port', 'Av. de la Industria 18', 'Madrid', 'ES', 40.4168, -3.7038]],
            ['code' => 'SLO_BERLIN', 'region' => 'EU', 'prefix' => 'EUR', 'km' => 980, 'o' => ['Ljubljana Central Yard', 'Brnciceva 41', 'Ljubljana', 'SI', 46.0910, 14.5240], 'd' => ['Berlin GVZ Grossbeeren', 'Ostring 4', 'Berlin', 'DE', 52.5200, 13.4050]],
        ];

        $corridorLocations = [];
        foreach ($corridors as $corridor) {
            $origin = Location::firstOrCreate(
                ['name' => $corridor['o'][0]],
                [
                    'address' => $corridor['o'][1],
                    'city' => $corridor['o'][2],
                    'country' => $corridor['o'][3],
                    'region' => $corridor['region'],
                    'lat' => $corridor['o'][4],
                    'lng' => $corridor['o'][5],
                    'type' => 'warehouse',
                ]
            );
            $dest = Location::firstOrCreate(
                ['name' => $corridor['d'][0]],
                [
                    'address' => $corridor['d'][1],
                    'city' => $corridor['d'][2],
                    'country' => $corridor['d'][3],
                    'region' => $corridor['region'],
                    'lat' => $corridor['d'][4],
                    'lng' => $corridor['d'][5],
                    'type' => 'customer',
                ]
            );
            $corridorLocations[] = ['corridor' => $corridor, 'origin' => $origin, 'destination' => $dest];
        }

        // 8. 100 Shipments + 300 Freight Units + PODs + Dispatch Assignments
        $customers = [
            'Nordic MedTech GmbH', 'Kestrel Automotive AG', 'Vanguard Retail Supply',
            'Helios Solar Systems', 'Alpine Fresh Foods', 'Apex ColdChain Pharma',
            'BlueRidge Electronics', 'Meridian Aerospace Parts',
        ];
        $shipmentStatuses = [
            ShipmentStatus::Delivered->value,
            ShipmentStatus::Delivered->value,
            ShipmentStatus::Delivered->value,
            ShipmentStatus::InTransit->value,
            ShipmentStatus::InTransit->value,
            ShipmentStatus::Loading->value,
            ShipmentStatus::Scheduled->value,
            ShipmentStatus::Queued->value,
            ShipmentStatus::Delayed->value,
            ShipmentStatus::Cancelled->value,
        ];
        $unitDescriptions = [
            'Biotech Cold Pallets',
            'EV Powertrain Crates',
            'Industrial CNC Valves',
            'Solar Inverter Modules',
            'Retail Electronics Cartons',
            'Chilled Fresh Containers',
        ];

        $shipments = collect();
        $freightUnitCounter = 6477719200;

        for ($i = 0; $i < 100; $i++) {
            $pair = $corridorLocations[$i % count($corridorLocations)];
            $corridor = $pair['corridor'];
            $status = $shipmentStatuses[$i % count($shipmentStatuses)];
            $isQueuedUnassigned = $status === ShipmentStatus::Queued->value && $i % 2 === 0;
            $vehicle = $isQueuedUnassigned ? null : $vehicles[$i % $vehicles->count()];
            $driver = $isQueuedUnassigned ? null : $drivers[$i % $drivers->count()];

            $dayOffset = (int) floor($i / 10) - 5;
            $scheduledStart = now()->addDays($dayOffset)->setHour(7 + ($i % 8))->setMinute(0)->setSecond(0);
            $scheduledEnd = (clone $scheduledStart)->addHours(max(6, (int) round($corridor['km'] / 82)));

            $progress = match ($status) {
                ShipmentStatus::Delivered->value => 100,
                ShipmentStatus::InTransit->value => 35 + (($i * 11) % 55),
                ShipmentStatus::Delayed->value => 62,
                ShipmentStatus::Loading->value => 15,
                ShipmentStatus::Scheduled->value => 5,
                default => 0,
            };

            $shipment = Shipment::create([
                'reference' => sprintf('%s-%08d', $corridor['prefix'], 14672900 + $i),
                'origin_id' => $pair['origin']->id,
                'destination_id' => $pair['destination']->id,
                'customer_name' => $customers[$i % count($customers)],
                'status' => $status,
                'progress_percent' => $progress,
                'vehicle_id' => $vehicle?->id,
                'driver_id' => $driver?->id,
                'scheduled_start' => $scheduledStart,
                'scheduled_end' => $scheduledEnd,
                'actual_start' => in_array($status, [ShipmentStatus::InTransit->value, ShipmentStatus::Delivered->value, ShipmentStatus::Delayed->value], true)
                    ? $scheduledStart
                    : null,
                'actual_end' => $status === ShipmentStatus::Delivered->value ? $scheduledEnd : null,
                'dispatcher_id' => $dispatcher->id,
                'distance_km' => $corridor['km'],
                'revenue' => round($corridor['km'] * 2.45 + 650 + ($i % 7) * 180, 2),
                'notes' => $status === ShipmentStatus::Delayed->value
                    ? 'Weather & border checkpoint congestion reported.'
                    : 'Standard corridor handling protocol.',
            ]);
            $shipments->push($shipment);

            // 3 Freight Units per shipment = 300 total freight units
            for ($u = 0; $u < 3; $u++) {
                $freightUnitCounter++;
                FreightUnit::create([
                    'reference' => (string) $freightUnitCounter,
                    'shipment_id' => $shipment->id,
                    'description' => $unitDescriptions[($i + $u) % count($unitDescriptions)],
                    'weight_kg' => 850 + ((($i * 3 + $u) * 190) % 1250),
                    'pallets' => 1 + (($i + $u) % 3),
                    'route_code' => $corridor['code'],
                    'status' => match ($status) {
                        ShipmentStatus::Delivered->value => 'delivered',
                        ShipmentStatus::InTransit->value, ShipmentStatus::Delayed->value => 'in_transit',
                        ShipmentStatus::Loading->value => 'loaded',
                        default => 'unassigned',
                    },
                    'fragile' => ($i + $u) % 4 === 0,
                    'temperature_controlled' => ($i + $u) % 5 === 0,
                    'priority' => match (($i + $u) % 6) {
                        0 => 'critical',
                        1, 2 => 'express',
                        default => 'standard',
                    },
                ]);
            }

            if ($status === ShipmentStatus::Delivered->value) {
                ProofOfDelivery::create([
                    'shipment_id' => $shipment->id,
                    'signed_by' => 'Dock Receiver #'.(100 + $i),
                    'signature_path' => "pod/signatures/{$shipment->reference}.png",
                    'photo_path' => "pod/photos/{$shipment->reference}.jpg",
                    'notes' => 'Received intact with unbroken seal.',
                    'delivered_at' => $scheduledEnd,
                ]);
            }

            // Shareable customer tracking link
            ShipmentTrackingLink::create([
                'shipment_id' => $shipment->id,
                'is_active' => true,
                'allow_documents' => true,
                'expires_at' => now()->addDays(45),
                'view_count' => ($i % 9) + 1,
                'last_viewed_at' => $i % 3 === 0 ? now()->subMinutes(15 + $i) : null,
                'created_by' => $dispatcher->id,
            ]);

            // Multi-stop progress sequence (Pickup -> Mid-Corridor Checkpoint -> Delivery)
            $midLat = round(($pair['origin']->lat + $pair['destination']->lat) / 2, 7);
            $midLng = round(($pair['origin']->lng + $pair['destination']->lng) / 2, 7);
            $midPlanned = (clone $scheduledStart)->addMinutes((int) round($scheduledStart->diffInMinutes($scheduledEnd) / 2));

            $pickupStatus = match ($status) {
                ShipmentStatus::Queued->value, ShipmentStatus::Scheduled->value => 'pending',
                ShipmentStatus::Loading->value => 'arrived',
                default => 'completed',
            };
            $waypointStatus = match ($status) {
                ShipmentStatus::Delivered->value => 'completed',
                ShipmentStatus::Delayed->value => 'delayed',
                ShipmentStatus::InTransit->value => $progress >= 60 ? 'completed' : 'approaching',
                default => 'pending',
            };
            $deliveryStatus = match ($status) {
                ShipmentStatus::Delivered->value => 'completed',
                ShipmentStatus::Delayed->value => 'delayed',
                ShipmentStatus::InTransit->value => $progress >= 75 ? 'approaching' : 'pending',
                default => 'pending',
            };

            ShipmentStop::create([
                'shipment_id' => $shipment->id,
                'sequence' => 1,
                'type' => 'pickup',
                'location_id' => $pair['origin']->id,
                'name' => $pair['origin']->name,
                'address' => $pair['origin']->address,
                'city' => $pair['origin']->city,
                'country' => $pair['origin']->country,
                'lat' => $pair['origin']->lat,
                'lng' => $pair['origin']->lng,
                'status' => $pickupStatus,
                'planned_arrival_at' => (clone $scheduledStart)->subMinutes(45),
                'planned_departure_at' => $scheduledStart,
                'actual_arrival_at' => in_array($pickupStatus, ['arrived', 'completed'], true) ? (clone $scheduledStart)->subMinutes(30) : null,
                'actual_departure_at' => $pickupStatus === 'completed' ? $scheduledStart : null,
                'notes' => 'Origin loading dock & BOL seal check.',
            ]);

            ShipmentStop::create([
                'shipment_id' => $shipment->id,
                'sequence' => 2,
                'type' => $corridor['region'] === 'EU' ? 'customs' : 'waypoint',
                'name' => $corridor['region'] === 'EU'
                    ? "{$corridor['code']} Corridor Customs & Weighbridge"
                    : "{$corridor['code']} Corridor Relay Checkpoint",
                'address' => "Interstate Corridor {$corridor['code']}",
                'city' => $pair['origin']->city.' – '.$pair['destination']->city,
                'country' => $pair['origin']->country,
                'lat' => $midLat,
                'lng' => $midLng,
                'status' => $waypointStatus,
                'planned_arrival_at' => $midPlanned,
                'planned_departure_at' => (clone $midPlanned)->addMinutes(30),
                'actual_arrival_at' => in_array($waypointStatus, ['completed', 'delayed'], true) ? $midPlanned : null,
                'actual_departure_at' => $waypointStatus === 'completed' ? (clone $midPlanned)->addMinutes(25) : null,
                'notes' => $waypointStatus === 'delayed' ? 'Checkpoint queue / weather delay reported.' : 'Scheduled corridor check-in.',
            ]);

            ShipmentStop::create([
                'shipment_id' => $shipment->id,
                'sequence' => 3,
                'type' => 'delivery',
                'location_id' => $pair['destination']->id,
                'name' => $pair['destination']->name,
                'address' => $pair['destination']->address,
                'city' => $pair['destination']->city,
                'country' => $pair['destination']->country,
                'lat' => $pair['destination']->lat,
                'lng' => $pair['destination']->lng,
                'status' => $deliveryStatus,
                'planned_arrival_at' => $scheduledEnd,
                'planned_departure_at' => (clone $scheduledEnd)->addMinutes(45),
                'actual_arrival_at' => $deliveryStatus === 'completed' ? $scheduledEnd : null,
                'actual_departure_at' => $deliveryStatus === 'completed' ? (clone $scheduledEnd)->addMinutes(20) : null,
                'notes' => 'Consignee dock unloading & e-POD capture.',
            ]);

            if ($i < 12) {
                $slug = strtolower(preg_replace('/[^a-zA-Z0-9]+/', '.', $shipment->customer_name ?? 'customer'));
                ShipmentNotificationSubscription::create([
                    'shipment_id' => $shipment->id,
                    'channel' => 'email',
                    'recipient' => "logistics@{$slug}.example.com",
                    'recipient_name' => $shipment->customer_name.' Receiving',
                    'events' => ['pickup', 'delay', 'delivery'],
                    'enabled' => true,
                    'created_by' => $dispatcher->id,
                ]);
            }

            // Create dispatch board entries for the 24 most recent non-cancelled shipments
            if ($i < 24 && $status !== ShipmentStatus::Cancelled->value) {
                $dispatchStatus = match ($status) {
                    ShipmentStatus::Delivered->value => DispatchStatus::Completed->value,
                    ShipmentStatus::InTransit->value, ShipmentStatus::Delayed->value => DispatchStatus::EnRoute->value,
                    ShipmentStatus::Scheduled->value, ShipmentStatus::Loading->value => DispatchStatus::Assigned->value,
                    default => DispatchStatus::Unassigned->value,
                };

                DispatchAssignment::create([
                    'shipment_id' => $shipment->id,
                    'driver_id' => $dispatchStatus === DispatchStatus::Unassigned->value ? null : $driver?->id,
                    'vehicle_id' => $dispatchStatus === DispatchStatus::Unassigned->value ? null : $vehicle?->id,
                    'status' => $dispatchStatus,
                    'sent_to_driver_at' => in_array($dispatchStatus, [DispatchStatus::Assigned->value, DispatchStatus::EnRoute->value], true)
                        ? now()->subHours(2)
                        : null,
                ]);
            }
        }

        // 9. Load Plans with Bay Assignments for the first 8 vehicles
        for ($v = 0; $v < 8; $v++) {
            $vehicle = $vehicles[$v];
            $vehicleShipment = $shipments->firstWhere('vehicle_id', $vehicle->id) ?? $shipments[$v];
            $bays = Bay::where('bay_layout_id', $vehicle->bay_layout_id)->orderBy('row')->orderBy('col')->get();

            $loadPlan = LoadPlan::create([
                'code' => sprintf('C%d-%02d_1', ($v % 3) + 1, 11 + $v),
                'vehicle_id' => $vehicle->id,
                'shipment_id' => $vehicleShipment->id,
                'status' => $v % 2 === 0 ? LoadPlanStatus::Planning->value : LoadPlanStatus::Loaded->value,
                'created_by' => $dispatcher->id,
                'loaded_at' => $v % 2 === 0 ? null : now()->subHours(3),
            ]);

            $units = FreightUnit::where('shipment_id', $vehicleShipment->id)->limit(min(3, $bays->count()))->get();
            foreach ($units as $seq => $unit) {
                $bay = $bays[$seq] ?? null;
                if ($bay) {
                    LoadPlanAssignment::create([
                        'load_plan_id' => $loadPlan->id,
                        'freight_unit_id' => $unit->id,
                        'bay_id' => $bay->id,
                        'sequence' => $seq + 1,
                    ]);
                }
            }
        }

        // 10. GPS Position History (10 historical breadcrumbs per vehicle = 300 rows)
        foreach ($vehicles as $idx => $vehicle) {
            $depot = $depots[$idx % $depots->count()];
            $activeShipment = $shipments->firstWhere('vehicle_id', $vehicle->id);
            $startLat = $activeShipment?->origin?->lat ?? $depot->lat;
            $startLng = $activeShipment?->origin?->lng ?? $depot->lng;
            $endLat = $activeShipment?->destination?->lat ?? ($depot->lat + 1.4);
            $endLng = $activeShipment?->destination?->lng ?? ($depot->lng + 1.8);

            $rows = [];
            for ($step = 0; $step < 10; $step++) {
                $t = $step / 9;
                $rows[] = [
                    'vehicle_id' => $vehicle->id,
                    'lat' => round($startLat + ($endLat - $startLat) * $t, 6),
                    'lng' => round($startLng + ($endLng - $startLng) * $t, 6),
                    'speed' => $vehicle->status === VehicleStatus::InTransit ? round(74 + sin($step) * 14, 1) : 0,
                    'heading' => ($idx * 37 + $step * 8) % 360,
                    'recorded_at' => now()->subMinutes((9 - $step) * 35),
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            }
            GpsPosition::insert($rows);

            $latest = end($rows);
            if ($latest) {
                VehicleLatestPosition::upsert(
                    [$latest],
                    ['vehicle_id'],
                    ['lat', 'lng', 'speed', 'heading', 'recorded_at', 'updated_at']
                );
            }
        }

        // 11. Work Orders (18 orders across open, in_progress, done)
        $woStatuses = [WorkOrderStatus::Open->value, WorkOrderStatus::InProgress->value, WorkOrderStatus::Done->value];
        $woTitles = [
            'Air Brake Compressor & Pad Service',
            'DPF Filter Regeneration & Sensor Swap',
            'Preventive 150,000 km B-Service',
            'Drive Axle Tire Set Replacement',
            'ThermoKing Reefer Calibration',
            'Battery Bank & Alternator Check',
        ];
        for ($w = 0; $w < 18; $w++) {
            $vehicle = $vehicles[$w % $vehicles->count()];
            $status = $woStatuses[$w % count($woStatuses)];
            WorkOrder::create([
                'code' => sprintf('WO-2026-%04d', 1001 + $w),
                'vehicle_id' => $vehicle->id,
                'title' => $woTitles[$w % count($woTitles)],
                'category' => ['Brakes', 'Engine', 'Preventive', 'Tires', 'Refrigeration', 'Electrical'][$w % 6],
                'priority' => ['high', 'critical', 'medium', 'low'][$w % 4],
                'status' => $status,
                'cost' => 640 + ($w * 185),
                'vendor' => $w % 2 === 0 ? 'NordWerk Fleet Service' : 'Midwest Heavy Diesel Care',
                'mechanic' => ['J. Baumann', 'R. Kowalski', 'M. Alvarez', 'P. De Vries'][$w % 4],
                'notes' => 'OEM diagnostic checklist attached.',
                'opened_at' => now()->subDays(15 - ($w % 12)),
                'scheduled_at' => now()->addDays(($w % 14) - 4),
                'closed_at' => $status === WorkOrderStatus::Done->value ? now()->subDays(1) : null,
            ]);
        }

        // 12. Fuel Logs (60 logs, including 5 flagged anomalies)
        $stations = ['Shell EuroTruck A2', 'Aral Autohof Elbe', 'OMV Brenner Hub', 'Love’s Travel Stop #412', 'Pilot Flying J #708'];
        for ($f = 0; $f < 60; $f++) {
            $vehicle = $vehicles[$f % 20];
            $driver = $drivers[$f % $drivers->count()];
            $distanceKm = 740 + (($f * 95) % 480);
            $isAnomaly = $f % 12 === 5;
            $liters = round(($distanceKm / 100) * ($isAnomaly ? 46.0 : 29.5 + ($f % 5)), 2);
            $unitPrice = $vehicle->depot?->region === 'EU' ? 1.78 : 1.12;

            FuelLog::create([
                'vehicle_id' => $vehicle->id,
                'driver_id' => $driver->id,
                'liters' => $liters,
                'cost' => round($liters * $unitPrice, 2),
                'odometer_km' => max(10000, $vehicle->odometer_km - ($f * 320)),
                'distance_km' => $distanceKm,
                'station' => $stations[$f % count($stations)],
                'filled_at' => now()->subDays((int) floor($f / 2)),
                'is_anomaly' => $isAnomaly,
                'anomaly_reason' => $isAnomaly ? 'Fuel consumption +45% above vehicle rolling average.' : null,
            ]);
        }

        // 13. Initial Operational Alerts
        Alert::create([
            'type' => 'license_expiry',
            'severity' => AlertSeverity::Critical->value,
            'driver_id' => $drivers[3]->id,
            'message' => "Driver {$drivers[3]->user->name} commercial license is expired.",
        ]);
        Alert::create([
            'type' => 'document_expiry',
            'severity' => AlertSeverity::Warning->value,
            'vehicle_id' => $vehicles[0]->id,
            'message' => "Insurance policy for {$vehicles[0]->plate} expires in 12 days.",
        ]);
        Alert::create([
            'type' => 'shipment_delay',
            'severity' => AlertSeverity::Critical->value,
            'shipment_id' => $shipments->firstWhere('status', ShipmentStatus::Delayed)?->id,
            'message' => 'Corridor delay exceeded 90 minutes due to border customs queue.',
        ]);
        Alert::create([
            'type' => 'fuel_anomaly',
            'severity' => AlertSeverity::Warning->value,
            'vehicle_id' => $vehicles[5]->id,
            'message' => "Abnormal fuel burn detected on {$vehicles[5]->plate} (46.0 L/100km).",
        ]);
        Alert::create([
            'type' => 'maintenance_due',
            'severity' => AlertSeverity::Warning->value,
            'vehicle_id' => $vehicles[0]->id,
            'message' => "Preventive B-Service overdue by 300 km for {$vehicles[0]->plate}.",
        ]);
    }

    private function createLayout(string $name, int $rows, int $cols, float $maxWeightKg): BayLayout
    {
        $layout = BayLayout::create([
            'name' => $name,
            'rows' => $rows,
            'cols' => $cols,
        ]);

        $letters = ['A', 'B', 'C', 'D'];
        for ($r = 1; $r <= $rows; $r++) {
            for ($c = 1; $c <= $cols; $c++) {
                Bay::create([
                    'bay_layout_id' => $layout->id,
                    'code' => $letters[$r - 1].$c,
                    'row' => $r,
                    'col' => $c,
                    'max_weight_kg' => $maxWeightKg,
                ]);
            }
        }

        return $layout;
    }
}
