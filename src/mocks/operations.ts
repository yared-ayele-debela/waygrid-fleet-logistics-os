import type {
  ActivityEvent,
  AlertItem,
  CompanySettings,
  FuelEntry,
  Geofence,
  MaintenanceOrder,
  NotificationRule,
  ServiceReminder,
} from '@/types';
import { MOCK_VEHICLES } from './vehicles';
import { MOCK_DRIVERS } from './drivers';
import { MOCK_DEPOTS } from './depots';

function isoDaysAgo(days: number): string {
  const d = new Date('2026-12-10T14:00:00Z');
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export const MOCK_MAINTENANCE_ORDERS: MaintenanceOrder[] = [
  {
    id: 'wo-101',
    code: 'WO-2026-101',
    vehicleId: 'veh-04',
    vehiclePlate: 'DE-771-HH',
    title: 'Air Brake Compressor & Pad Replacement',
    category: 'Brakes',
    status: 'in_progress',
    priority: 'high',
    scheduledDate: '2026-12-10',
    completedDate: null,
    costUsd: 1840,
    vendor: 'NordWerk Truck Service Hamburg',
    mechanic: 'J. Baumann',
    odometerKm: 231900,
    notes: 'Front axle pads at 15% wear; pressure valve replaced.',
  },
  {
    id: 'wo-102',
    code: 'WO-2026-102',
    vehicleId: 'veh-22',
    vehiclePlate: 'US-IL-5093',
    title: 'DPF Filter Regeneration & Sensor Swap',
    category: 'Engine',
    status: 'in_progress',
    priority: 'critical',
    scheduledDate: '2026-12-10',
    completedDate: null,
    costUsd: 2650,
    vendor: 'Midwest Heavy Diesel Care',
    mechanic: 'R. Kowalski',
    odometerKm: 342800,
    notes: 'Check-engine fault P2463 cleared after sensor replacement.',
  },
  {
    id: 'wo-103',
    code: 'WO-2026-103',
    vehicleId: 'veh-31',
    vehiclePlate: 'US-IL-8314',
    title: 'ThermoKing Reefer Condenser Service',
    category: 'Refrigeration',
    status: 'open',
    priority: 'high',
    scheduledDate: '2026-12-12',
    completedDate: null,
    costUsd: 1420,
    vendor: 'ColdLine Fleet Tech',
    mechanic: 'M. Alvarez',
    odometerKm: 378100,
    notes: 'Cooling delta drifted +1.8C on long-haul route.',
  },
  {
    id: 'wo-104',
    code: 'WO-2026-104',
    vehicleId: 'veh-01',
    vehiclePlate: 'NL-482-HL',
    title: '150,000 km Preventive B-Service',
    category: 'Preventive',
    status: 'open',
    priority: 'medium',
    scheduledDate: '2026-12-15',
    completedDate: null,
    costUsd: 980,
    vendor: 'Volvo Truck Center Rotterdam',
    mechanic: 'P. De Vries',
    odometerKm: 142850,
    notes: 'Oil, filters, AdBlue injector check, alignment.',
  },
  {
    id: 'wo-105',
    code: 'WO-2026-105',
    vehicleId: 'veh-02',
    vehiclePlate: 'NL-882-TR',
    title: 'Drive Axle Tire Set Replacement (4x)',
    category: 'Tires',
    status: 'done',
    priority: 'medium',
    scheduledDate: '2026-12-04',
    completedDate: '2026-12-05',
    costUsd: 2480,
    vendor: 'Euromaster Rotterdam',
    mechanic: 'K. Hendriks',
    odometerKm: 185100,
    notes: 'Mounted Michelin X Line Energy D2 tires.',
  },
  {
    id: 'wo-106',
    code: 'WO-2026-106',
    vehicleId: 'veh-17',
    vehiclePlate: 'US-IL-4402',
    title: 'Alternator & Battery Bank Inspection',
    category: 'Electrical',
    status: 'done',
    priority: 'low',
    scheduledDate: '2026-11-29',
    completedDate: '2026-11-30',
    costUsd: 690,
    vendor: 'Chicago Fleet Electric',
    mechanic: 'D. Simmons',
    odometerKm: 191200,
    notes: 'Replaced auxiliary AGM battery cell #3.',
  },
  {
    id: 'wo-107',
    code: 'WO-2026-107',
    vehicleId: 'veh-19',
    vehiclePlate: 'US-TX-9041',
    title: '120,000 km Full PM Inspection',
    category: 'Preventive',
    status: 'done',
    priority: 'medium',
    scheduledDate: '2026-12-02',
    completedDate: '2026-12-02',
    costUsd: 1120,
    vendor: 'Peterbilt of Dallas',
    mechanic: 'T. Morales',
    odometerKm: 120400,
    notes: 'All DOT checklist items passed.',
  },
  {
    id: 'wo-108',
    code: 'WO-2026-108',
    vehicleId: 'veh-15',
    vehiclePlate: 'NL-905-RT',
    title: 'Hybrid Inverter Cooling Pump Overhaul',
    category: 'Electrical',
    status: 'open',
    priority: 'critical',
    scheduledDate: '2026-12-11',
    completedDate: null,
    costUsd: 3450,
    vendor: 'Scania Benelux Workshop',
    mechanic: 'H. Janssen',
    odometerKm: 318200,
    notes: 'Awaiting OEM pump module from Södertälje.',
  },
];

export const MOCK_SERVICE_REMINDERS: ServiceReminder[] = MOCK_VEHICLES.slice(0, 10).map(
  (veh, idx) => {
    const remainingKm = veh.nextServiceKm - veh.odometerKm;
    const severity: ServiceReminder['severity'] =
      remainingKm < 0 ? 'overdue' : remainingKm < 3000 ? 'due_soon' : 'ok';
    return {
      id: `rem-${veh.id}`,
      vehicleId: veh.id,
      vehiclePlate: veh.plate,
      serviceType: idx % 2 === 0 ? 'Preventive B-Service' : 'Brake & Safety Inspection',
      dueKm: veh.nextServiceKm,
      currentKm: veh.odometerKm,
      dueDate: veh.nextServiceDate,
      severity,
    };
  },
);

const FUEL_STATIONS = [
  { station: 'Shell EuroTruck A2', city: 'Utrecht, NL' },
  { station: 'Aral Autohof Elbe', city: 'Hamburg, DE' },
  { station: 'OMV Brenner Hub', city: 'Innsbruck, AT' },
  { station: 'Love’s Travel Stop #412', city: 'Joliet, IL' },
  { station: 'Pilot Flying J #708', city: 'Fort Worth, TX' },
  { station: 'TA Petro Stopping Center', city: 'Macon, GA' },
];

export const MOCK_FUEL_ENTRIES: FuelEntry[] = Array.from({ length: 42 }).map((_, idx) => {
  const vehicle = MOCK_VEHICLES[idx % 24];
  const driver =
    MOCK_DRIVERS.find((d) => d.id === vehicle.driverId) ?? MOCK_DRIVERS[idx % MOCK_DRIVERS.length];
  const stationInfo =
    vehicle.region === 'EU'
      ? FUEL_STATIONS[idx % 3]
      : FUEL_STATIONS[3 + (idx % 3)];
  const anomaly = idx % 11 === 3;
  const kmSinceLastFill = 720 + ((idx * 135) % 640);
  const baseLiters = Math.round((kmSinceLastFill / 100) * (anomaly ? 44.5 : 29.5 + (idx % 6)));
  const pricePerLiterUsd = vehicle.region === 'EU' ? 1.78 : 1.09;
  const totalCostUsd = Number((baseLiters * pricePerLiterUsd).toFixed(2));
  const litersPer100Km = Number(((baseLiters / kmSinceLastFill) * 100).toFixed(1));
  const costPerKmUsd = Number((totalCostUsd / kmSinceLastFill).toFixed(2));

  return {
    id: `fuel-${String(idx + 1).padStart(3, '0')}`,
    vehicleId: vehicle.id,
    vehiclePlate: vehicle.plate,
    driverId: driver.id,
    driverName: driver.name,
    date: isoDaysAgo(Math.floor(idx / 2)),
    station: stationInfo.station,
    city: stationInfo.city,
    liters: baseLiters,
    pricePerLiterUsd,
    totalCostUsd,
    odometerKm: vehicle.odometerKm - idx * 420,
    kmSinceLastFill,
    litersPer100Km,
    costPerKmUsd,
    anomaly,
    anomalyReason: anomaly
      ? 'Fuel burn +41% above rolling 30-day fleet baseline'
      : null,
  };
});

export const MOCK_ALERTS: AlertItem[] = [
  {
    id: 'alt-1',
    title: 'Customs Hold on #HL-8910',
    description: 'Rotterdam → Warsaw corridor delayed +3h at border check.',
    severity: 'critical',
    category: 'delay',
    entityId: 'shp-011',
    entityLabel: '#HL-8910',
    createdAt: '2026-12-10T21:40:00Z',
    read: false,
  },
  {
    id: 'alt-2',
    title: 'CDL License Expired',
    description: 'Tobias Richter (DE-771-HH) license expired 4 days ago — dispatch locked.',
    severity: 'critical',
    category: 'document',
    entityId: 'drv-04',
    entityLabel: 'Tobias Richter',
    createdAt: '2026-12-10T19:15:00Z',
    read: false,
  },
  {
    id: 'alt-3',
    title: 'Fuel Consumption Anomaly',
    description: 'Vehicle DE-409-HL logged 44.5 L/100km (+41% vs baseline).',
    severity: 'warning',
    category: 'fuel',
    entityId: 'veh-03',
    entityLabel: 'DE-409-HL',
    createdAt: '2026-12-10T18:05:00Z',
    read: false,
  },
  {
    id: 'alt-4',
    title: 'Overdue Preventive Service',
    description: 'NL-482-HL crossed 142,850 km service reminder threshold.',
    severity: 'warning',
    category: 'maintenance',
    entityId: 'veh-01',
    entityLabel: 'NL-482-HL',
    createdAt: '2026-12-10T16:30:00Z',
    read: false,
  },
  {
    id: 'alt-5',
    title: 'Insurance Expiring in 18 Days',
    description: 'Cargo liability policy for US-TX-9041 requires renewal upload.',
    severity: 'warning',
    category: 'document',
    entityId: 'veh-19',
    entityLabel: 'US-TX-9041',
    createdAt: '2026-12-10T14:22:00Z',
    read: true,
  },
  {
    id: 'alt-6',
    title: 'Geofence Entry: Chicago Cross-Dock',
    description: 'US-IL-4402 entered Chicago perimeter 14 minutes ahead of schedule.',
    severity: 'info',
    category: 'geofence',
    entityId: 'veh-17',
    entityLabel: 'US-IL-4402',
    createdAt: '2026-12-10T13:10:00Z',
    read: true,
  },
];

export const MOCK_ACTIVITIES: ActivityEvent[] = [
  {
    id: 'act-1',
    actor: 'Maya Patel',
    action: 'dispatched shipment',
    target: '#HL-8924 (Rotterdam → Berlin)',
    timestamp: '12 mins ago',
    type: 'dispatch',
  },
  {
    id: 'act-2',
    actor: 'Sofia Ramirez',
    action: 'uploaded signed POD for',
    target: '#HL-8912 (Dallas → Atlanta)',
    timestamp: '34 mins ago',
    type: 'shipment',
  },
  {
    id: 'act-3',
    actor: 'Henrik Lindqvist',
    action: 'opened work order',
    target: 'WO-2026-103 on US-IL-8314',
    timestamp: '1 hr ago',
    type: 'maintenance',
  },
  {
    id: 'act-4',
    actor: 'Lucas Meyer',
    action: 'logged fuel refill (310 L) for',
    target: 'NL-482-HL at Shell EuroTruck A2',
    timestamp: '2 hrs ago',
    type: 'fuel',
  },
  {
    id: 'act-5',
    actor: 'Anja Hoffmann',
    action: 'completed pre-trip safety inspection on',
    target: 'DE-409-HL',
    timestamp: '3 hrs ago',
    type: 'driver',
  },
  {
    id: 'act-6',
    actor: 'Elena Rostova',
    action: 'approved bay load plan for',
    target: 'US-TX-9041 (91% capacity)',
    timestamp: '4 hrs ago',
    type: 'dispatch',
  },
];

export const MOCK_GEOFENCES: Geofence[] = MOCK_DEPOTS.map((d) => ({
  id: `gf-${d.id}`,
  name: d.name,
  type: 'depot',
  lat: d.lat,
  lng: d.lng,
  radiusMeters: 28000,
  color: d.region === 'EU' ? '#7C3AED' : '#84CC16',
}));

export const MOCK_COMPANY_SETTINGS: CompanySettings = {
  companyName: 'Waygrid Logistics Group',
  legalEntity: 'Waygrid International Freight B.V. / Inc.',
  taxId: 'NL862910442B01',
  hqAddress: 'Maasvlakte Plaza 12, 3199 DB Rotterdam, Netherlands',
  timezone: 'Europe/Amsterdam',
  defaultCurrency: 'USD',
  distanceUnit: 'km',
  weightUnit: 'kg',
};

export const MOCK_NOTIFICATION_RULES: NotificationRule[] = [
  {
    id: 'rule-1',
    name: 'Shipment Delay > 30 Minutes',
    event: 'shipment.delayed',
    channels: { email: true, sms: true, inApp: true },
    enabled: true,
  },
  {
    id: 'rule-2',
    name: 'Document / CDL Expiry (< 30 Days)',
    event: 'compliance.expiring',
    channels: { email: true, sms: false, inApp: true },
    enabled: true,
  },
  {
    id: 'rule-3',
    name: 'Fuel Consumption Anomaly (> +25%)',
    event: 'fuel.anomaly',
    channels: { email: true, sms: false, inApp: true },
    enabled: true,
  },
  {
    id: 'rule-4',
    name: 'Bay Weight Overload Warning',
    event: 'load_plan.overloaded',
    channels: { email: false, sms: true, inApp: true },
    enabled: true,
  },
  {
    id: 'rule-5',
    name: 'Geofence Depot Arrival / Departure',
    event: 'telemetry.geofence',
    channels: { email: false, sms: false, inApp: true },
    enabled: false,
  },
];
