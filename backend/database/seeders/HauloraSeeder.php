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
use App\Models\Integration;
use App\Models\LoadPlan;
use App\Models\LoadPlanAssignment;
use App\Models\Location;
use App\Models\MaintenanceSchedule;
use App\Models\NotificationRule;
use App\Models\ProofOfDelivery;
use App\Models\Shipment;
use App\Models\ShipmentDocument;
use App\Models\ShipmentNotificationSubscription;
use App\Models\ShipmentStop;
use App\Models\ShipmentTrackingLink;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleDocument;
use App\Models\VehicleLatestPosition;
use App\Models\WorkOrder;
use App\Services\SettingsService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class HauloraSeeder extends Seeder
{
    public function run(): void
    {
        activity()->disableLogging();

        try {
            $this->seedAll();
        } finally {
            activity()->enableLogging();
        }
    }

    private function seedAll(): void
    {
        $password = Hash::make('password');
        $nowStr = now()->toDateTimeString();

        // 1. Core & Regional Staff Users (8 staff accounts)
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

        $extraStaff = [
            ['email' => 'ops.eu@haulora.io', 'name' => 'Willem Van Der Berg', 'role' => UserRole::FleetManager->value, 'locale' => 'nl'],
            ['email' => 'ops.us@haulora.io', 'name' => 'Rachel Thornton', 'role' => UserRole::FleetManager->value, 'locale' => 'en'],
            ['email' => 'dispatch.eu@haulora.io', 'name' => 'Lukas Schneider', 'role' => UserRole::Dispatcher->value, 'locale' => 'de'],
            ['email' => 'dispatch.us@haulora.io', 'name' => 'Devon Morales', 'role' => UserRole::Dispatcher->value, 'locale' => 'en'],
            ['email' => 'compliance@haulora.io', 'name' => 'Amelie Laurent', 'role' => UserRole::Admin->value, 'locale' => 'fr'],
        ];
        foreach ($extraStaff as $staffSeed) {
            $staffUser = User::firstOrCreate(
                ['email' => $staffSeed['email']],
                [
                    'name' => $staffSeed['name'],
                    'password' => $password,
                    'role' => $staffSeed['role'],
                    'locale' => $staffSeed['locale'],
                ]
            );
            $staffUser->syncRoles([$staffSeed['role']]);
        }

        // 2. Company settings, notification rules, and third-party integrations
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
            NotificationRule::firstOrCreate([
                'user_id' => $fleetManager->id,
                'event' => $event,
                'channel' => 'sms',
            ], ['enabled' => in_array($event, ['shipment.delayed', 'license.expiring'], true)]);
        }

        // Seed all 5 third-party integrations with encrypted sample credentials on active connectors
        foreach (SettingsService::INTEGRATION_CATALOG as $idx => $entry) {
            $isActive = $idx < 2;
            Integration::firstOrCreate(
                ['provider' => $entry['provider']],
                [
                    'name' => $entry['name'],
                    'category' => $entry['category'],
                    'description' => $entry['description'],
                    'enabled' => $isActive,
                    'endpoint_url' => $isActive
                        ? sprintf('https://hooks.waygrid-demo.example/%s/sync', $entry['provider'])
                        : null,
                    'credentials' => $isActive
                        ? [
                            'api_key' => sprintf('wg_demo_%s_94%02d', $entry['provider'], 10 + $idx),
                            'webhook_secret' => sprintf('whsec_demo_%s_77%02d', $entry['provider'], 20 + $idx),
                        ]
                        : null,
                    'settings' => $entry['default_settings'],
                    'last_synced_at' => $isActive ? now()->subMinutes(12 + $idx * 9) : null,
                    'last_sync_status' => $isActive ? 'success' : null,
                    'last_sync_message' => $isActive ? 'Synced 50 records (HTTP 200).' : null,
                    'last_sync_records' => $isActive ? 50 : 0,
                ]
            );
        }

        // 3. 10 Regional Depots (5 EU + 5 US) & 14 Geofences
        $depotSeeds = [
            ['name' => 'Rotterdam Europort Hub', 'code' => 'RTM-01', 'address' => 'Maasvlakte Plaza 12', 'city' => 'Rotterdam', 'country' => 'Netherlands', 'region' => 'EU', 'lat' => 51.9244, 'lng' => 4.4777, 'capacity_trucks' => 28],
            ['name' => 'Hamburg Elbe Terminal', 'code' => 'HAM-02', 'address' => 'Altenwerder Damm 88', 'city' => 'Hamburg', 'country' => 'Germany', 'region' => 'EU', 'lat' => 53.5511, 'lng' => 9.9937, 'capacity_trucks' => 24],
            ['name' => 'Ljubljana Adria Cross-Dock', 'code' => 'SLO-03', 'address' => 'Letaliska Cesta 32', 'city' => 'Ljubljana', 'country' => 'Slovenia', 'region' => 'EU', 'lat' => 46.0569, 'lng' => 14.5058, 'capacity_trucks' => 20],
            ['name' => 'Antwerp Scheldt Gateway', 'code' => 'ANR-04', 'address' => 'Haven 1420 Kallo', 'city' => 'Antwerp', 'country' => 'Belgium', 'region' => 'EU', 'lat' => 51.2194, 'lng' => 4.4025, 'capacity_trucks' => 22],
            ['name' => 'Milan Lombardy Interporto', 'code' => 'MIL-05', 'address' => 'Via Emilia 45', 'city' => 'Milan', 'country' => 'Italy', 'region' => 'EU', 'lat' => 45.4642, 'lng' => 9.1900, 'capacity_trucks' => 18],
            ['name' => 'Chicago Midwest Cross-Dock', 'code' => 'CHI-01', 'address' => '4200 S Pulaski Rd', 'city' => 'Chicago', 'country' => 'United States', 'region' => 'US', 'lat' => 41.8781, 'lng' => -87.6298, 'capacity_trucks' => 30],
            ['name' => 'Dallas Southern Freight Yard', 'code' => 'DAL-02', 'address' => '8100 Intermodal Pkwy', 'city' => 'Dallas', 'country' => 'United States', 'region' => 'US', 'lat' => 32.7767, 'lng' => -96.7970, 'capacity_trucks' => 24],
            ['name' => 'Atlanta Southeast Logistics Park', 'code' => 'ATL-03', 'address' => '2900 Forest Pkwy', 'city' => 'Atlanta', 'country' => 'United States', 'region' => 'US', 'lat' => 33.7490, 'lng' => -84.3880, 'capacity_trucks' => 22],
            ['name' => 'Los Angeles Harbor Terminal', 'code' => 'LAX-04', 'address' => '1750 E Lomita Blvd', 'city' => 'Los Angeles', 'country' => 'United States', 'region' => 'US', 'lat' => 33.7701, 'lng' => -118.1937, 'capacity_trucks' => 26],
            ['name' => 'Newark Atlantic Port Yard', 'code' => 'EWR-05', 'address' => '1210 Corbin St', 'city' => 'Newark', 'country' => 'United States', 'region' => 'US', 'lat' => 40.6895, 'lng' => -74.1502, 'capacity_trucks' => 24],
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

        // Additional customs, restricted, and customer geofence zones
        $extraGeofences = [
            ['name' => 'Brenner Pass Alpine Customs Zone', 'type' => 'restricted', 'center_lat' => 47.0031, 'center_lng' => 11.5059, 'radius_m' => 18000, 'color' => '#EF4444'],
            ['name' => 'Calais Eurotunnel Border Control', 'type' => 'restricted', 'center_lat' => 50.9316, 'center_lng' => 1.8147, 'radius_m' => 15000, 'color' => '#F59E0B'],
            ['name' => 'Berlin GVZ Consignee Hub', 'type' => 'customer', 'center_lat' => 52.3520, 'center_lng' => 13.3110, 'radius_m' => 12000, 'color' => '#0EA5E9'],
            ['name' => 'Seattle Pacific Cold-Chain Dock', 'type' => 'warehouse', 'center_lat' => 47.5712, 'center_lng' => -122.3410, 'radius_m' => 14000, 'color' => '#10B981'],
        ];
        foreach ($extraGeofences as $gf) {
            Geofence::create($gf);
        }

        // 4. Bay Layouts (A1..C5 = 3x5, A1..B6 = 2x6, A1..B4 = 2x4)
        $layout3x5 = $this->createLayout('Heavy Semi-Trailer 15-Bay (A1–C5)', 3, 5, 2200);
        $layout2x6 = $this->createLayout('Long-Haul Curtain-Sider 12-Bay (A1–B6)', 2, 6, 2400);
        $layout2x4 = $this->createLayout('Regional Box Truck 8-Bay (A1–B4)', 2, 4, 1800);
        $layouts = [$layout3x5, $layout2x6, $layout2x4];

        // 5. 40 Drivers across EU & US depots (driver@haulora.io as Driver #1)
        $driverNames = [
            'Lucas Meyer', 'Sander Bakker', 'Anja Hoffmann', 'Tobias Richter', 'Marek Kowalski',
            'Claire Dubois', 'Matteo Conti', 'Pieter Vermeer', 'Stefan Novak', 'Elena Popescu',
            'Marcus Vance', 'Derrick Holloway', 'Sofia Ramirez', 'Caleb Dawson', 'Jordan Brooks',
            'Tanya Kowalczyk', 'Anthony Russo', 'Nadia Okafor', 'Logan McAllister', 'Grace Chen',
            'Bram De Vries', 'Katrin Lindner', 'Tomasz Zielinski', 'Lorenzo Ferrari', 'Nora Bergstrom',
            'Henrik Solberg', 'Ines Carvalho', 'Janek Horvat', 'Camille Moreau', 'Fabian Keller',
            'Carlos Mendoza', 'Brianna Cooper', 'Trevor Callahan', 'Kendra Washington', 'Miguel Ortega',
            'Hannah Gallagher', 'Isaiah Bennett', 'Samantha Alvarez', 'Owen Fitzgerald', 'Priya Nair',
        ];

        $violationTypes = ['Speeding', 'HOS Exceeded', 'Harsh Braking', 'Idling', 'Inspection Defect'];
        $violationDescs = [
            'Speeding' => 'Exceeded corridor highway speed threshold (+14 km/h) on A2 segment.',
            'HOS Exceeded' => 'Exceeded continuous driving limit during highway congestion.',
            'Harsh Braking' => 'Sudden deceleration event logged near terminal ramp.',
            'Idling' => 'Extended PTO/engine idling (>45 min) recorded outside loading bay.',
            'Inspection Defect' => 'Minor trailer marker lamp defect flagged during pre-trip DVIR.',
        ];

        $drivers = collect($driverNames)->map(function (string $name, int $idx) use ($depots, $password, $violationTypes, $violationDescs): Driver {
            $email = $idx === 0
                ? 'driver@haulora.io'
                : strtolower(str_replace(' ', '.', $name)).'@haulora.io';

            $user = User::firstOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => $password,
                    'role' => UserRole::Driver->value,
                    'locale' => $idx < 20 ? 'de' : 'en',
                ]
            );
            $user->syncRoles([UserRole::Driver->value]);

            $depot = $depots[$idx % $depots->count()];
            $expiryDays = match ($idx) {
                3, 23 => -6 - ($idx % 5),   // expired licenses for testing conflict detection & alerts
                1, 10, 19, 31 => 10 + ($idx % 14), // expiring within 30 days
                default => 140 + ($idx * 13),
            };

            $licenseClass = $depot->region === 'EU'
                ? ($idx % 5 === 0 ? 'C1E' : 'CE')
                : ($idx % 5 === 0 ? 'CDL-B' : 'CDL-A');

            $driver = Driver::create([
                'user_id' => $user->id,
                'depot_id' => $depot->id,
                'license_number' => sprintf('%s-%02d-%06d', $depot->region, $idx + 1, 481200 + $idx * 137),
                'license_class' => $licenseClass,
                'license_expires_at' => now()->addDays($expiryDays)->toDateString(),
                'phone' => $depot->region === 'EU'
                    ? '+31 6 4100 '.str_pad((string) (1000 + $idx * 37), 4, '0', STR_PAD_LEFT)
                    : '+1 312 555 '.str_pad((string) (1100 + $idx * 41), 4, '0', STR_PAD_LEFT),
                'status' => match (true) {
                    in_array($idx, [3, 23], true) => 'off_duty',
                    $idx % 11 === 8 => 'on_leave',
                    $idx % 4 === 0 => 'available',
                    $idx % 3 === 0 => 'on_duty',
                    default => 'driving',
                },
                'performance_score' => in_array($idx, [3, 23], true) ? 81 : min(99, 85 + ($idx % 15)),
                'hours_this_week' => in_array($idx, [14, 34], true) ? 58.5 : round(16 + (($idx * 3.7) % 36), 1),
            ]);

            if ($idx % 3 === 1 || $idx === 3 || $idx === 23) {
                $vType = in_array($idx, [3, 23], true) ? 'HOS Exceeded' : $violationTypes[$idx % count($violationTypes)];
                DriverViolation::create([
                    'driver_id' => $driver->id,
                    'type' => $vType,
                    'severity' => in_array($vType, ['HOS Exceeded', 'Speeding'], true) ? 'high' : ($vType === 'Inspection Defect' ? 'medium' : 'low'),
                    'description' => $violationDescs[$vType],
                    'occurred_at' => now()->subDays(3 + ($idx % 20)),
                    'resolved_at' => in_array($idx, [3, 14, 23], true) ? null : now()->subDays(1 + ($idx % 4)),
                ]);
            }

            return $driver;
        });

        // 6. 50 Vehicles across EU & US depots (diverse types, OEMs, fuel types)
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
            ['Iveco', 'S-Way NP 460', 'Tanker', 24500, 24, 'lng'],
            ['Mack', 'Anthem 64T', 'Flatbed', 25000, 28, 'diesel'],
            ['Scania', '45R BEV', 'Refrigerated', 21000, 26, 'electric'],
            ['Ford', 'E-Transit Cargo', 'Sprinter Van', 3800, 6, 'electric'],
            ['Volvo', 'VNL 860 Hybrid', 'Semi-Truck', 26500, 33, 'hybrid'],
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

        $vehicleDocRows = [];
        $scheduleRows = [];

        $vehicles = collect(range(1, 50))->map(function (int $num) use ($depots, $drivers, $layouts, $makesModels, $vehicleStatuses, $nowStr, &$vehicleDocRows, &$scheduleRows): Vehicle {
            $idx = $num - 1;
            $depot = $depots[$idx % $depots->count()];
            [$make, $model, $type, $capacity, $pallets, $fuel] = $makesModels[$idx % count($makesModels)];
            $driver = $idx < $drivers->count() ? $drivers[$idx] : null;
            $layout = in_array($type, ['Box Truck', 'Sprinter Van'], true)
                ? $layouts[2]
                : ($idx % 2 === 0 ? $layouts[0] : $layouts[1]);
            $prefix = $depot->region === 'EU'
                ? ['NL', 'DE', 'SI', 'BE', 'IT'][$idx % 5]
                : ['US-IL', 'US-TX', 'US-GA', 'US-CA', 'US-NJ'][$idx % 5];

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
                'odometer_km' => 38000 + ($idx * 8200),
                'current_driver_id' => $driver?->id,
                'vin' => sprintf('HL2026%s%09d', $depot->region, 104820000 + $num * 7919),
                'year' => 2021 + ($idx % 6),
                'fuel_type' => $fuel,
            ]);

            // Vehicle Documents (3 per vehicle = 150 compliance documents)
            $vehicleDocRows[] = [
                'public_id' => (string) Str::ulid(),
                'vehicle_id' => $vehicle->id,
                'type' => 'Registration',
                'name' => 'Commercial Registration Certificate',
                'file_path' => "documents/vehicles/{$vehicle->plate}_registration.pdf",
                'expires_at' => now()->addDays(210 + $idx)->toDateString(),
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];
            $vehicleDocRows[] = [
                'public_id' => (string) Str::ulid(),
                'vehicle_id' => $vehicle->id,
                'type' => 'Insurance',
                'name' => 'Cargo & Fleet Liability Policy',
                'file_path' => "documents/vehicles/{$vehicle->plate}_insurance.pdf",
                'expires_at' => now()->addDays($idx % 7 === 0 ? 12 : 165)->toDateString(),
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];
            $vehicleDocRows[] = [
                'public_id' => (string) Str::ulid(),
                'vehicle_id' => $vehicle->id,
                'type' => 'Inspection',
                'name' => 'Annual DOT / TUV Safety Inspection',
                'file_path' => "documents/vehicles/{$vehicle->plate}_inspection.pdf",
                'expires_at' => now()->addDays($idx % 11 === 0 ? -4 : 115)->toDateString(),
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];

            // 2 Recurring Maintenance Schedules per vehicle = 100 schedules
            $scheduleRows[] = [
                'public_id' => (string) Str::ulid(),
                'vehicle_id' => $vehicle->id,
                'type' => 'Preventive B-Service',
                'interval_km' => 30000,
                'interval_days' => 180,
                'last_done_at' => now()->subDays(120 + ($idx % 70))->toDateTimeString(),
                'last_done_odometer_km' => max(0, $vehicle->odometer_km - 26500),
                'next_due_at' => now()->addDays($idx % 5 === 0 ? 5 : 42 + ($idx % 30))->toDateTimeString(),
                'next_due_km' => $vehicle->odometer_km + ($idx % 5 === 0 ? -300 : 3500 + ($idx % 5) * 800),
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];
            $scheduleRows[] = [
                'public_id' => (string) Str::ulid(),
                'vehicle_id' => $vehicle->id,
                'type' => $type === 'Refrigerated' ? 'Reefer Calibration & Coolant Check' : 'Brake & Tire Safety Audit',
                'interval_km' => 15000,
                'interval_days' => 90,
                'last_done_at' => now()->subDays(55 + ($idx % 35))->toDateTimeString(),
                'last_done_odometer_km' => max(0, $vehicle->odometer_km - 12000),
                'next_due_at' => now()->addDays($idx % 8 === 0 ? -2 : 14 + ($idx % 25))->toDateTimeString(),
                'next_due_km' => $vehicle->odometer_km + ($idx % 8 === 0 ? -150 : 2800),
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];

            return $vehicle;
        });

        foreach (array_chunk($vehicleDocRows, 200) as $chunk) {
            VehicleDocument::insert($chunk);
        }
        foreach (array_chunk($scheduleRows, 200) as $chunk) {
            MaintenanceSchedule::insert($chunk);
        }

        // 7. 12 International & Interstate Corridors & Locations
        $corridors = [
            ['code' => 'NYK-LDN', 'region' => 'US', 'prefix' => 'USA', 'km' => 940, 'o' => ['New York Port Terminal', '1210 Corbin St', 'New York', 'US', 40.7128, -74.0060], 'd' => ['London Gateway Distribution', 'Stanford-le-Hope SS17', 'London', 'GB', 51.5074, -0.1278]],
            ['code' => 'CHI-DAL', 'region' => 'US', 'prefix' => 'USA', 'km' => 1485, 'o' => ['Chicago Midwest Hub', '4200 S Pulaski Rd', 'Chicago', 'US', 41.8781, -87.6298], 'd' => ['Dallas Intermodal Yard', '8100 Intermodal Pkwy', 'Dallas', 'US', 32.7767, -96.7970]],
            ['code' => 'LAX-SEA', 'region' => 'US', 'prefix' => 'USA', 'km' => 1830, 'o' => ['Los Angeles Freight Port', '1750 E Lomita Blvd', 'Los Angeles', 'US', 34.0522, -118.2437], 'd' => ['Seattle Pacific Depot', '3400 E Marginal Way S', 'Seattle', 'US', 47.6062, -122.3321]],
            ['code' => 'MIA-ATL', 'region' => 'US', 'prefix' => 'USA', 'km' => 1068, 'o' => ['Miami Cargo Gateway', '9400 NW 104th St', 'Miami', 'US', 25.7617, -80.1918], 'd' => ['Atlanta Logistics Park', '2900 Forest Pkwy', 'Atlanta', 'US', 33.7490, -84.3880]],
            ['code' => 'DEN-PHX', 'region' => 'US', 'prefix' => 'USA', 'km' => 1325, 'o' => ['Denver Front Range Hub', '5100 Havana St', 'Denver', 'US', 39.7392, -104.9903], 'd' => ['Phoenix Southwest Depot', '6200 W Buckeye Rd', 'Phoenix', 'US', 33.4484, -112.0740]],
            ['code' => 'SLO_MADRID', 'region' => 'EU', 'prefix' => 'EUR', 'km' => 1915, 'o' => ['Ljubljana Adria Terminal', 'Letaliska Cesta 32', 'Ljubljana', 'SI', 46.0569, 14.5058], 'd' => ['Madrid Coslada Dry Port', 'Av. de la Industria 18', 'Madrid', 'ES', 40.4168, -3.7038]],
            ['code' => 'SLO_BERLIN', 'region' => 'EU', 'prefix' => 'EUR', 'km' => 980, 'o' => ['Ljubljana Central Yard', 'Brnciceva 41', 'Ljubljana', 'SI', 46.0910, 14.5240], 'd' => ['Berlin GVZ Grossbeeren', 'Ostring 4', 'Berlin', 'DE', 52.5200, 13.4050]],
            ['code' => 'RTM-MIL', 'region' => 'EU', 'prefix' => 'EUR', 'km' => 1045, 'o' => ['Rotterdam Maasvlakte Pier', 'Maasvlakte Plaza 12', 'Rotterdam', 'NL', 51.9244, 4.4777], 'd' => ['Milan Interporto Hub', 'Via Emilia 45', 'Milan', 'IT', 45.4642, 9.1900]],
            ['code' => 'HAM-PAR', 'region' => 'EU', 'prefix' => 'EUR', 'km' => 910, 'o' => ['Hamburg Elbe Freight Quay', 'Altenwerder Damm 88', 'Hamburg', 'DE', 53.5511, 9.9937], 'd' => ['Paris Roissy Logistics Park', 'Rue du Cargo 14', 'Paris', 'FR', 48.8566, 2.3522]],
            ['code' => 'ANT-WAR', 'region' => 'EU', 'prefix' => 'EUR', 'km' => 1265, 'o' => ['Antwerp Scheldt Terminal', 'Haven 1420 Kallo', 'Antwerp', 'BE', 51.2194, 4.4025], 'd' => ['Warsaw Pruszkow Distribution', 'ul. Parzniewska 18', 'Warsaw', 'PL', 52.2297, 21.0122]],
            ['code' => 'NYC-CHI', 'region' => 'US', 'prefix' => 'USA', 'km' => 1270, 'o' => ['Newark Port Intermodal', '1210 Corbin St', 'Newark', 'US', 40.6895, -74.1502], 'd' => ['Chicago O-Hare Cargo Hub', '518 Express Center Dr', 'Chicago', 'US', 41.9742, -87.9073]],
            ['code' => 'DAL-LAX', 'region' => 'US', 'prefix' => 'USA', 'km' => 2310, 'o' => ['Dallas Alliance Freight Hub', '2200 Westport Pkwy', 'Dallas', 'US', 32.9870, -97.3188], 'd' => ['Inland Empire Logistics Yard', '1900 E Airport Dr', 'Ontario', 'US', 34.0633, -117.6509]],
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

        // 8. 180 Shipments + 540 Freight Units + 540 Stops + Documents + PODs + Tracking Links + 40 Dispatch Jobs
        $customers = [
            'Nordic MedTech GmbH', 'Kestrel Automotive AG', 'Vanguard Retail Supply',
            'Helios Solar Systems', 'Alpine Fresh Foods', 'Apex ColdChain Pharma',
            'BlueRidge Electronics', 'Meridian Aerospace Parts', 'Veloce Industrial Robotics',
            'RheinMetallurgy Logistics', 'Pacific Coast Organics', 'Summit Semiconductors Inc.',
            'EuroChem Specialty Solutions', 'Heartland Agri-Machinery',
        ];
        $shipmentStatuses = [
            ShipmentStatus::Delivered->value,
            ShipmentStatus::Delivered->value,
            ShipmentStatus::Delivered->value,
            ShipmentStatus::Delivered->value,
            ShipmentStatus::InTransit->value,
            ShipmentStatus::InTransit->value,
            ShipmentStatus::Loading->value,
            ShipmentStatus::Scheduled->value,
            ShipmentStatus::Queued->value,
            ShipmentStatus::Delayed->value,
            ShipmentStatus::Delivered->value,
            ShipmentStatus::Cancelled->value,
        ];
        $unitDescriptions = [
            'Biotech Cold Pallets',
            'EV Powertrain Crates',
            'Industrial CNC Valves',
            'Solar Inverter Modules',
            'Retail Electronics Cartons',
            'Chilled Fresh Containers',
            'Aerospace Turbine Housings',
            'Pharmaceutical Temp-Controlled Boxes',
            'Specialty Chemical IBC Drums',
            'Automated Warehouse Conveyors',
        ];

        $shipments = collect();
        $freightUnitCounter = 6477719200;
        $freightUnitRows = [];
        $stopRows = [];
        $shipmentDocRows = [];
        $podRows = [];
        $trackingLinkRows = [];
        $subscriptionRows = [];

        for ($i = 0; $i < 180; $i++) {
            $pair = $corridorLocations[$i % count($corridorLocations)];
            $corridor = $pair['corridor'];
            $status = $shipmentStatuses[$i % count($shipmentStatuses)];
            $isQueuedUnassigned = $status === ShipmentStatus::Queued->value && $i % 2 === 0;
            $vehicle = $isQueuedUnassigned ? null : $vehicles[$i % $vehicles->count()];
            $driver = $isQueuedUnassigned ? null : $drivers[$i % $drivers->count()];

            // Spread across the past 40 days up to +10 days ahead so weekly utilization trends & Gantt charts are richly populated
            if ($i < 48) {
                // Recent & upcoming window (-5 to +8 days) for active operations & Gantt
                $dayOffset = ($i % 14) - 5;
            } else {
                // Historical 6-week window (-42 to -4 days) for multi-week reports
                $dayOffset = -4 - (($i * 3) % 38);
                if (in_array($status, [ShipmentStatus::Queued->value, ShipmentStatus::Scheduled->value], true)) {
                    $status = ShipmentStatus::Delivered->value;
                }
            }

            $scheduledStart = now()->addDays($dayOffset)->setHour(6 + ($i % 10))->setMinute(($i % 4) * 15)->setSecond(0);
            $durationHours = max(6, (int) round($corridor['km'] / 78));
            $scheduledEnd = (clone $scheduledStart)->addHours($durationHours);

            $progress = match ($status) {
                ShipmentStatus::Delivered->value => 100,
                ShipmentStatus::InTransit->value => 30 + (($i * 13) % 62),
                ShipmentStatus::Delayed->value => 55 + (($i * 7) % 25),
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
                'revenue' => round($corridor['km'] * 2.45 + 650 + ($i % 9) * 185, 2),
                'notes' => $status === ShipmentStatus::Delayed->value
                    ? 'Weather & border checkpoint congestion reported.'
                    : 'Standard corridor handling protocol.',
            ]);
            $shipments->push($shipment);

            // 3 Freight Units per shipment = 540 total freight units
            for ($u = 0; $u < 3; $u++) {
                $freightUnitCounter++;
                $freightUnitRows[] = [
                    'public_id' => (string) Str::ulid(),
                    'reference' => (string) $freightUnitCounter,
                    'shipment_id' => $shipment->id,
                    'description' => $unitDescriptions[($i + $u) % count($unitDescriptions)],
                    'weight_kg' => 820 + ((($i * 3 + $u) * 195) % 1280),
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
                    'created_at' => $nowStr,
                    'updated_at' => $nowStr,
                ];
            }

            // Shipment compliance documents (BOL + Customs for EU/cross-border)
            $shipmentDocRows[] = [
                'public_id' => (string) Str::ulid(),
                'shipment_id' => $shipment->id,
                'name' => "Bill of Lading {$shipment->reference}.pdf",
                'type' => 'BOL',
                'file_path' => null,
                'size_kb' => 180 + ($i % 140),
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];
            if ($corridor['region'] === 'EU' || $i % 3 === 0) {
                $shipmentDocRows[] = [
                    'public_id' => (string) Str::ulid(),
                    'shipment_id' => $shipment->id,
                    'name' => $corridor['region'] === 'EU'
                        ? "EUR.1 Customs Manifest {$shipment->reference}.pdf"
                        : "Commercial Packing List {$shipment->reference}.pdf",
                    'type' => $corridor['region'] === 'EU' ? 'Customs' : 'Packing List',
                    'file_path' => null,
                    'size_kb' => 125 + ($i % 90),
                    'created_at' => $nowStr,
                    'updated_at' => $nowStr,
                ];
            }

            if ($status === ShipmentStatus::Delivered->value) {
                $podRows[] = [
                    'public_id' => (string) Str::ulid(),
                    'shipment_id' => $shipment->id,
                    'signed_by' => 'Dock Receiver #'.(100 + $i),
                    'signature_path' => "pod/signatures/{$shipment->reference}.png",
                    'photo_path' => "pod/photos/{$shipment->reference}.jpg",
                    'notes' => 'Received intact with unbroken seal.',
                    'delivered_at' => $scheduledEnd->toDateTimeString(),
                    'created_at' => $nowStr,
                    'updated_at' => $nowStr,
                ];
            }

            // Shareable customer tracking link
            $trackingLinkRows[] = [
                'public_id' => (string) Str::ulid(),
                'shipment_id' => $shipment->id,
                'token' => Str::random(40),
                'is_active' => true,
                'allow_documents' => true,
                'expires_at' => now()->addDays(45)->toDateTimeString(),
                'revoked_at' => null,
                'view_count' => ($i % 14) + 1,
                'last_viewed_at' => $i % 3 === 0 ? now()->subMinutes(15 + ($i % 180))->toDateTimeString() : null,
                'created_by' => $dispatcher->id,
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];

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

            $stopRows[] = [
                'public_id' => (string) Str::ulid(),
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
                'planned_arrival_at' => (clone $scheduledStart)->subMinutes(45)->toDateTimeString(),
                'planned_departure_at' => $scheduledStart->toDateTimeString(),
                'actual_arrival_at' => in_array($pickupStatus, ['arrived', 'completed'], true) ? (clone $scheduledStart)->subMinutes(30)->toDateTimeString() : null,
                'actual_departure_at' => $pickupStatus === 'completed' ? $scheduledStart->toDateTimeString() : null,
                'notes' => 'Origin loading dock & BOL seal check.',
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];

            $stopRows[] = [
                'public_id' => (string) Str::ulid(),
                'shipment_id' => $shipment->id,
                'sequence' => 2,
                'type' => $corridor['region'] === 'EU' ? 'customs' : 'waypoint',
                'location_id' => null,
                'name' => $corridor['region'] === 'EU'
                    ? "{$corridor['code']} Corridor Customs & Weighbridge"
                    : "{$corridor['code']} Corridor Relay Checkpoint",
                'address' => "Interstate Corridor {$corridor['code']}",
                'city' => $pair['origin']->city.' – '.$pair['destination']->city,
                'country' => $pair['origin']->country,
                'lat' => $midLat,
                'lng' => $midLng,
                'status' => $waypointStatus,
                'planned_arrival_at' => $midPlanned->toDateTimeString(),
                'planned_departure_at' => (clone $midPlanned)->addMinutes(30)->toDateTimeString(),
                'actual_arrival_at' => in_array($waypointStatus, ['completed', 'delayed'], true) ? $midPlanned->toDateTimeString() : null,
                'actual_departure_at' => $waypointStatus === 'completed' ? (clone $midPlanned)->addMinutes(25)->toDateTimeString() : null,
                'notes' => $waypointStatus === 'delayed' ? 'Checkpoint queue / weather delay reported.' : 'Scheduled corridor check-in.',
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];

            $stopRows[] = [
                'public_id' => (string) Str::ulid(),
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
                'planned_arrival_at' => $scheduledEnd->toDateTimeString(),
                'planned_departure_at' => (clone $scheduledEnd)->addMinutes(45)->toDateTimeString(),
                'actual_arrival_at' => $deliveryStatus === 'completed' ? $scheduledEnd->toDateTimeString() : null,
                'actual_departure_at' => $deliveryStatus === 'completed' ? (clone $scheduledEnd)->addMinutes(20)->toDateTimeString() : null,
                'notes' => 'Consignee dock unloading & e-POD capture.',
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];

            if ($i < 30) {
                $slug = strtolower(preg_replace('/[^a-zA-Z0-9]+/', '.', $shipment->customer_name ?? 'customer'));
                $subscriptionRows[] = [
                    'public_id' => (string) Str::ulid(),
                    'shipment_id' => $shipment->id,
                    'channel' => 'email',
                    'recipient' => "logistics@{$slug}.example.com",
                    'recipient_name' => $shipment->customer_name.' Receiving',
                    'webhook_secret' => null,
                    'events' => json_encode(['pickup', 'delay', 'delivery']),
                    'enabled' => true,
                    'created_by' => $dispatcher->id,
                    'created_at' => $nowStr,
                    'updated_at' => $nowStr,
                ];
            }

            // Create dispatch board entries for the 40 most recent non-cancelled shipments
            if ($i < 44 && $status !== ShipmentStatus::Cancelled->value) {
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
                        ? now()->subHours(1 + ($i % 6))
                        : null,
                ]);
            }
        }

        foreach (array_chunk($freightUnitRows, 200) as $chunk) {
            FreightUnit::insert($chunk);
        }
        foreach (array_chunk($shipmentDocRows, 200) as $chunk) {
            ShipmentDocument::insert($chunk);
        }
        foreach (array_chunk($podRows, 200) as $chunk) {
            ProofOfDelivery::insert($chunk);
        }
        foreach (array_chunk($trackingLinkRows, 200) as $chunk) {
            ShipmentTrackingLink::insert($chunk);
        }
        foreach (array_chunk($stopRows, 200) as $chunk) {
            ShipmentStop::insert($chunk);
        }
        if ($subscriptionRows !== []) {
            ShipmentNotificationSubscription::insert($subscriptionRows);
        }

        // 9. Load Plans with Bay Assignments for the first 16 vehicles
        for ($v = 0; $v < 16; $v++) {
            $vehicle = $vehicles[$v];
            $vehicleShipment = $shipments->firstWhere('vehicle_id', $vehicle->id) ?? $shipments[$v];
            $bays = Bay::where('bay_layout_id', $vehicle->bay_layout_id)->orderBy('row')->orderBy('col')->get();

            $loadPlan = LoadPlan::create([
                'code' => sprintf('C%d-%02d_1', ($v % 3) + 1, 11 + $v),
                'vehicle_id' => $vehicle->id,
                'shipment_id' => $vehicleShipment->id,
                'status' => $v % 2 === 0 ? LoadPlanStatus::Planning->value : LoadPlanStatus::Loaded->value,
                'created_by' => $dispatcher->id,
                'loaded_at' => $v % 2 === 0 ? null : now()->subHours(2 + ($v % 6)),
            ]);

            $units = FreightUnit::where('shipment_id', $vehicleShipment->id)->limit(min(3, $bays->count()))->get();
            foreach ($units as $seq => $unit) {
                // Spread assignments across front/rear and rows for realistic weight balance scenarios
                $bayIndex = ($seq * 3 + $v) % $bays->count();
                $bay = $bays[$bayIndex] ?? $bays[$seq] ?? null;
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

        // 10. GPS Position History (10 historical breadcrumbs per vehicle = 500 rows) + 50 Latest Positions
        $allGpsRows = [];
        $latestPositionRows = [];
        foreach ($vehicles as $idx => $vehicle) {
            $depot = $depots[$idx % $depots->count()];
            $activeShipment = $shipments->firstWhere('vehicle_id', $vehicle->id);
            $startLat = $activeShipment?->origin?->lat ?? $depot->lat;
            $startLng = $activeShipment?->origin?->lng ?? $depot->lng;
            $endLat = $activeShipment?->destination?->lat ?? ($depot->lat + 1.4);
            $endLng = $activeShipment?->destination?->lng ?? ($depot->lng + 1.8);

            $isElectric = ($vehicle->fuel_type?->value ?? $vehicle->fuel_type) === 'electric';
            $baseFuelPct = 58 + (($idx * 7) % 36);
            $vehicleRows = [];
            for ($step = 0; $step < 10; $step++) {
                $t = $step / 9;
                $speed = $vehicle->status === VehicleStatus::InTransit ? round(72 + sin($step + $idx) * 15, 1) : 0.0;
                $row = [
                    'vehicle_id' => $vehicle->id,
                    'lat' => round($startLat + ($endLat - $startLat) * $t, 6),
                    'lng' => round($startLng + ($endLng - $startLng) * $t, 6),
                    'speed' => $speed,
                    'heading' => ($idx * 37 + $step * 8) % 360,
                    'fuel_level_pct' => round(max(12, $baseFuelPct - ($step * ($speed > 0 ? 1.9 : 0.1))), 1),
                    'engine_temp_c' => $speed > 5 ? round(82 + (($idx + $step) % 10), 1) : round(35 + ($idx % 7), 1),
                    'battery_volts' => $isElectric ? round(394 + (($idx + $step) % 10) * 0.8, 1) : round(24.1 + (($idx + $step) % 7) * 0.1, 1),
                    'tire_pressure_psi' => round(101 + (($idx + $step) % 9), 1),
                    'recorded_at' => now()->subMinutes((9 - $step) * 30)->toDateTimeString(),
                    'created_at' => $nowStr,
                    'updated_at' => $nowStr,
                ];
                $vehicleRows[] = $row;
                $allGpsRows[] = $row;
            }

            $latest = end($vehicleRows);
            if ($latest) {
                $latestPositionRows[] = $latest;
            }
        }

        foreach (array_chunk($allGpsRows, 250) as $chunk) {
            GpsPosition::insert($chunk);
        }
        VehicleLatestPosition::upsert(
            $latestPositionRows,
            ['vehicle_id'],
            [
                'lat',
                'lng',
                'speed',
                'heading',
                'fuel_level_pct',
                'engine_temp_c',
                'battery_volts',
                'tire_pressure_psi',
                'recorded_at',
                'updated_at',
            ]
        );

        // 11. 36 Work Orders across open, in_progress, done
        $woStatuses = [WorkOrderStatus::Open->value, WorkOrderStatus::InProgress->value, WorkOrderStatus::Done->value];
        $woTitles = [
            'Air Brake Compressor & Pad Service',
            'DPF Filter Regeneration & Sensor Swap',
            'Preventive 150,000 km B-Service',
            'Drive Axle Tire Set Replacement',
            'ThermoKing Reefer Calibration',
            'Battery Bank & Alternator Check',
            'Fifth-Wheel Coupler Inspection & Lube',
            'EBS Wiring Harness Diagnostic',
            'HV Battery Thermal Loop Flush',
        ];
        for ($w = 0; $w < 36; $w++) {
            $vehicle = $vehicles[$w % $vehicles->count()];
            $status = $woStatuses[$w % count($woStatuses)];
            WorkOrder::create([
                'code' => sprintf('WO-2026-%04d', 1001 + $w),
                'vehicle_id' => $vehicle->id,
                'title' => $woTitles[$w % count($woTitles)],
                'category' => ['Brakes', 'Engine', 'Preventive', 'Tires', 'Refrigeration', 'Electrical'][$w % 6],
                'priority' => ['high', 'critical', 'medium', 'low'][$w % 4],
                'status' => $status,
                'cost' => 580 + ($w * 145),
                'vendor' => $w % 3 === 0 ? 'NordWerk Fleet Service' : ($w % 3 === 1 ? 'Midwest Heavy Diesel Care' : 'EuroTruck Master Workshop'),
                'mechanic' => ['J. Baumann', 'R. Kowalski', 'M. Alvarez', 'P. De Vries', 'T. Lindholm', 'D. Carter'][$w % 6],
                'notes' => 'OEM diagnostic checklist & parts invoice attached.',
                'opened_at' => now()->subDays(22 - ($w % 20)),
                'scheduled_at' => now()->addDays(($w % 24) - 8),
                'closed_at' => $status === WorkOrderStatus::Done->value ? now()->subDays(1 + ($w % 5)) : null,
            ]);
        }

        // 12. 120 Fuel Logs across 10 EU & US stations (including 10 flagged anomalies)
        $stations = [
            'Shell EuroTruck A2', 'Aral Autohof Elbe', 'OMV Brenner Hub',
            'TotalEnergies Antwerp Port', 'Ionity Megawatt Corridor',
            'Love’s Travel Stop #412', 'Pilot Flying J #708',
            'TA TravelCenter Dallas I-20', 'Petro Stopping Center Atlanta', 'BP Pulse Fleet Depot',
        ];
        $fuelLogRows = [];
        for ($f = 0; $f < 120; $f++) {
            $vehicle = $vehicles[$f % 35];
            $driver = $drivers[$f % $drivers->count()];
            $distanceKm = 680 + (($f * 95) % 540);
            $isAnomaly = $f % 12 === 5;
            $liters = round(($distanceKm / 100) * ($isAnomaly ? 46.5 : 28.5 + ($f % 6)), 2);
            $unitPrice = $vehicle->depot?->region === 'EU' ? 1.78 : 1.12;

            $fuelLogRows[] = [
                'public_id' => (string) Str::ulid(),
                'vehicle_id' => $vehicle->id,
                'driver_id' => $driver->id,
                'liters' => $liters,
                'cost' => round($liters * $unitPrice, 2),
                'odometer_km' => max(10000, $vehicle->odometer_km - ($f * 260)),
                'distance_km' => $distanceKm,
                'station' => $stations[$f % count($stations)],
                'filled_at' => now()->subDays((int) floor($f / 3))->toDateTimeString(),
                'is_anomaly' => $isAnomaly,
                'anomaly_reason' => $isAnomaly ? 'Fuel consumption +45% above vehicle rolling average.' : null,
                'created_at' => $nowStr,
                'updated_at' => $nowStr,
            ];
        }
        foreach (array_chunk($fuelLogRows, 200) as $chunk) {
            FuelLog::insert($chunk);
        }

        // 13. 14 Operational Alerts (mix of Critical, Warning, Info)
        $delayedShipments = $shipments->where('status', ShipmentStatus::Delayed)->values();
        $alertSeeds = [
            ['type' => 'license_expiry', 'severity' => AlertSeverity::Critical->value, 'driver_id' => $drivers[3]->id, 'message' => "Driver {$drivers[3]->user->name}'s commercial license is expired."],
            ['type' => 'license_expiry', 'severity' => AlertSeverity::Critical->value, 'driver_id' => $drivers[23]->id, 'message' => "Driver {$drivers[23]->user->name}'s commercial license is expired."],
            ['type' => 'license_expiry', 'severity' => AlertSeverity::Warning->value, 'driver_id' => $drivers[1]->id, 'message' => "Driver {$drivers[1]->user->name}'s CDL expires within 14 days."],
            ['type' => 'document_expiry', 'severity' => AlertSeverity::Warning->value, 'vehicle_id' => $vehicles[0]->id, 'message' => "Insurance policy for {$vehicles[0]->plate} expires in 12 days."],
            ['type' => 'document_expiry', 'severity' => AlertSeverity::Critical->value, 'vehicle_id' => $vehicles[11]->id, 'message' => "Annual safety inspection for {$vehicles[11]->plate} is overdue by 4 days."],
            ['type' => 'shipment_delay', 'severity' => AlertSeverity::Critical->value, 'shipment_id' => $delayedShipments->get(0)?->id, 'message' => 'Corridor delay exceeded 90 minutes due to Brenner border customs queue.'],
            ['type' => 'shipment_delay', 'severity' => AlertSeverity::Warning->value, 'shipment_id' => $delayedShipments->get(1)?->id, 'message' => 'Heavy rain advisory on I-35 corridor — ETA pushed back 55 minutes.'],
            ['type' => 'fuel_anomaly', 'severity' => AlertSeverity::Warning->value, 'vehicle_id' => $vehicles[5]->id, 'message' => "Abnormal fuel burn detected on {$vehicles[5]->plate} (46.5 L/100km)."],
            ['type' => 'fuel_anomaly', 'severity' => AlertSeverity::Warning->value, 'vehicle_id' => $vehicles[17]->id, 'message' => "Unexpected off-route fuel card charge flagged for {$vehicles[17]->plate}."],
            ['type' => 'maintenance_due', 'severity' => AlertSeverity::Warning->value, 'vehicle_id' => $vehicles[0]->id, 'message' => "Preventive B-Service overdue by 300 km for {$vehicles[0]->plate}."],
            ['type' => 'maintenance_due', 'severity' => AlertSeverity::Critical->value, 'vehicle_id' => $vehicles[8]->id, 'message' => "Brake & Tire Safety Audit overdue on {$vehicles[8]->plate}."],
            ['type' => 'geofence_breach', 'severity' => AlertSeverity::Info->value, 'vehicle_id' => $vehicles[2]->id, 'message' => "{$vehicles[2]->plate} entered Rotterdam Europort Hub geofence."],
            ['type' => 'geofence_breach', 'severity' => AlertSeverity::Warning->value, 'vehicle_id' => $vehicles[14]->id, 'message' => "{$vehicles[14]->plate} departed corridor geofence near Calais border control."],
            ['type' => 'hos_warning', 'severity' => AlertSeverity::Warning->value, 'driver_id' => $drivers[14]->id, 'message' => "Driver {$drivers[14]->user->name} reached 58.5 / 60 weekly HOS hours."],
        ];
        foreach ($alertSeeds as $aSeed) {
            Alert::create($aSeed);
        }

        // 14. Recent Operational Activity Log entries for Dashboard Activity Feed
        activity()->enableLogging();
        $recentOpsEvents = [
            [$dispatcher, 'dispatch', $shipments[0], "Dispatched {$shipments[0]->reference} ({$vehicles[0]->plate}) on EU corridor"],
            [$fleetManager, 'maintenance', $vehicles[5], "Opened critical brake & DPF work order for {$vehicles[5]->plate}"],
            [$dispatcher, 'load_plans', $vehicles[1], "Marked load plan C2-12_1 loaded for {$vehicles[1]->plate} (balanced 50/50)"],
            [$admin, 'integrations', $vehicles[0], 'Synced 50 telemetry records via Samsara Telematics & ELD'],
            [$dispatcher, 'shipments', $shipments[3], "Recorded signed e-POD for {$shipments[3]->reference}"],
            [$fleetManager, 'fuel', $vehicles[5], "Flagged +45% fuel burn anomaly at Aral Autohof Elbe on {$vehicles[5]->plate}"],
            [$admin, 'drivers', $drivers[3], "Triggered CDL expiry compliance alert for {$drivers[3]->user->name}"],
            [$dispatcher, 'shipments', $shipments[6], "Shared live customer tracking portal link for {$shipments[6]->reference}"],
        ];
        foreach ($recentOpsEvents as [$causer, $logName, $subject, $description]) {
            activity($logName)
                ->causedBy($causer)
                ->performedOn($subject)
                ->log($description);
        }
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
