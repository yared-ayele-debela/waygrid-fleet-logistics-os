import type { FreightUnit, LocationPoint, Shipment, ShipmentStatus } from '@/types';
import { MOCK_VEHICLES } from './vehicles';
import { MOCK_DRIVERS } from './drivers';

interface RouteCorridor {
  region: 'EU' | 'US';
  origin: LocationPoint;
  destination: LocationPoint;
  distanceKm: number;
}

const CORRIDORS: RouteCorridor[] = [
  {
    region: 'EU',
    origin: { city: 'Rotterdam', country: 'NL', address: 'Maasvlakte Plaza 12', lat: 51.9244, lng: 4.4777 },
    destination: { city: 'Berlin', country: 'DE', address: 'GVZ Großbeeren 4', lat: 52.52, lng: 13.405 },
    distanceKm: 658,
  },
  {
    region: 'EU',
    origin: { city: 'Hamburg', country: 'DE', address: 'Altenwerder Damm 88', lat: 53.5511, lng: 9.9937 },
    destination: { city: 'Milan', country: 'IT', address: 'Interporto Segrate 19', lat: 45.4642, lng: 9.19 },
    distanceKm: 1035,
  },
  {
    region: 'EU',
    origin: { city: 'Munich', country: 'DE', address: 'Riem Freight Park 7', lat: 48.1351, lng: 11.582 },
    destination: { city: 'Paris', country: 'FR', address: 'Garonor Aulnay-sous-Bois', lat: 48.8566, lng: 2.3522 },
    distanceKm: 842,
  },
  {
    region: 'EU',
    origin: { city: 'Rotterdam', country: 'NL', address: 'Waalhaven Zuidzijde 40', lat: 51.89, lng: 4.44 },
    destination: { city: 'Warsaw', country: 'PL', address: 'Blonie Logistics Center', lat: 52.2297, lng: 21.0122 },
    distanceKm: 1190,
  },
  {
    region: 'EU',
    origin: { city: 'Antwerp', country: 'BE', address: 'Kaai 1742 Beveren', lat: 51.2194, lng: 4.4025 },
    destination: { city: 'Vienna', country: 'AT', address: 'Freudenauer Hafen 14', lat: 48.2082, lng: 16.3738 },
    distanceKm: 1120,
  },
  {
    region: 'EU',
    origin: { city: 'Frankfurt', country: 'DE', address: 'CargoCity Süd Bldg 537', lat: 50.1109, lng: 8.6821 },
    destination: { city: 'Zurich', country: 'CH', address: 'Embraport Terminal 2', lat: 47.3769, lng: 8.5417 },
    distanceKm: 412,
  },
  {
    region: 'US',
    origin: { city: 'Chicago, IL', country: 'US', address: '4200 S Pulaski Rd', lat: 41.8781, lng: -87.6298 },
    destination: { city: 'Dallas, TX', country: 'US', address: '8100 Intermodal Pkwy', lat: 32.7767, lng: -96.797 },
    distanceKm: 1485,
  },
  {
    region: 'US',
    origin: { city: 'Dallas, TX', country: 'US', address: '5400 Alliance Gateway', lat: 32.98, lng: -97.31 },
    destination: { city: 'Atlanta, GA', country: 'US', address: '2900 Forest Pkwy', lat: 33.749, lng: -84.388 },
    distanceKm: 1258,
  },
  {
    region: 'US',
    origin: { city: 'Los Angeles, CA', country: 'US', address: '1750 E Lomita Blvd', lat: 34.0522, lng: -118.2437 },
    destination: { city: 'Phoenix, AZ', country: 'US', address: '6200 W Buckeye Rd', lat: 33.4484, lng: -112.074 },
    distanceKm: 598,
  },
  {
    region: 'US',
    origin: { city: 'Newark, NJ', country: 'US', address: '1210 Corbin St Port', lat: 40.7357, lng: -74.1724 },
    destination: { city: 'Chicago, IL', country: 'US', address: '3800 W 47th St', lat: 41.81, lng: -87.72 },
    distanceKm: 1272,
  },
  {
    region: 'US',
    origin: { city: 'Atlanta, GA', country: 'US', address: '1800 Moreland Ave SE', lat: 33.71, lng: -84.35 },
    destination: { city: 'Miami, FL', country: 'US', address: '9400 NW 104th St', lat: 25.7617, lng: -80.1918 },
    distanceKm: 1068,
  },
  {
    region: 'US',
    origin: { city: 'Seattle, WA', country: 'US', address: '3400 E Marginal Way S', lat: 47.6062, lng: -122.3321 },
    destination: { city: 'Denver, CO', country: 'US', address: '5100 Havana St', lat: 39.7392, lng: -104.9903 },
    distanceKm: 2115,
  },
];

const CUSTOMERS = [
  'Nordic MedTech GmbH',
  'Kestrel Automotive AG',
  'Vanguard Retail Supply',
  'Helios Solar Systems',
  'Alpine Fresh Foods',
  'Atlas Industrial Valves',
  'Apex ColdChain Pharma',
  'BlueRidge Electronics',
  'Solstice Consumer Goods',
  'EuroChem Specialty Logistics',
  'Meridian Aerospace Parts',
  'Redwood Building Materials',
];

const STATUS_DISTRIBUTION: ShipmentStatus[] = [
  'delivered',
  'delivered',
  'delivered',
  'delivered',
  'in_transit',
  'in_transit',
  'in_transit',
  'loading',
  'scheduled',
  'queued',
  'delayed',
  'delivered',
];

const FREIGHT_PALETTE = ['#7C3AED', '#65A30D', '#0EA5E9', '#D97706', '#6D28D9', '#059669'];

function buildUnits(shipmentIndex: number, shipmentId: string): FreightUnit[] {
  const count = 2 + (shipmentIndex % 4);
  const categories: FreightUnit['category'][] = ['Pallet', 'Crate', 'Container', 'Cold Box', 'Drum'];
  const names = [
    'Biotech Thermal Pallets',
    'EV Powertrain Modules',
    'Retail Apparel Cartons',
    'Precision CNC Housings',
    'Chilled Produce Crates',
    'Solar Inverter Units',
  ];

  return Array.from({ length: count }).map((_, i) => {
    const idx = shipmentIndex + i;
    const category = categories[idx % categories.length];
    return {
      id: `fu-${shipmentIndex + 1}-${i + 1}`,
      code: `FU-${String(100 + shipmentIndex * 4 + i).padStart(4, '0')}`,
      name: names[idx % names.length],
      category,
      weightKg: 950 + ((idx * 340) % 2400),
      volumeM3: Number((3.2 + ((idx * 1.3) % 6.5)).toFixed(1)),
      dimensionsCm: '120x80x140',
      fragile: idx % 3 === 0,
      temperatureControlled: category === 'Cold Box',
      priority: idx % 7 === 0 ? 'critical' : idx % 3 === 0 ? 'express' : 'standard',
      shipmentId,
      bayId: null,
      color: FREIGHT_PALETTE[idx % FREIGHT_PALETTE.length],
    };
  });
}

function isoHoursOffset(hoursOffset: number): string {
  const base = new Date('2026-12-10T18:00:00Z');
  base.setUTCHours(base.getUTCHours() + hoursOffset);
  return base.toISOString();
}

export const MOCK_SHIPMENTS: Shipment[] = Array.from({ length: 108 }).map((_, idx) => {
  const id = `shp-${String(idx + 1).padStart(3, '0')}`;
  const reference = `HL-${8900 + idx}`;
  const corridor = CORRIDORS[idx % CORRIDORS.length];
  const status = STATUS_DISTRIBUTION[idx % STATUS_DISTRIBUTION.length];

  const regionalVehicles = MOCK_VEHICLES.filter((v) => v.region === corridor.region);
  const regionalDrivers = MOCK_DRIVERS.filter((d) => d.region === corridor.region);

  const isUnassigned = status === 'queued' && idx % 2 === 0;
  const vehicle = isUnassigned ? null : regionalVehicles[idx % regionalVehicles.length];
  const driver = isUnassigned ? null : regionalDrivers[idx % regionalDrivers.length];

  const freightUnits = buildUnits(idx, id);
  const weightKg = freightUnits.reduce((sum, u) => sum + u.weightKg, 0);
  const revenueUsd = Math.round(corridor.distanceKm * 2.35 + weightKg * 0.14);

  const daySpread = Math.floor(idx / 8) - 6; // spans roughly last 14 days to next 7 days
  const departureOffsetHours = daySpread * 24 - (idx % 12);
  const transitHours = Math.max(5, Math.round(corridor.distanceKm / 72));

  const scheduledDeparture = isoHoursOffset(departureOffsetHours);
  const estimatedArrival = isoHoursOffset(
    departureOffsetHours + transitHours + (status === 'delayed' ? 4 : 0),
  );
  const actualArrival =
    status === 'delivered' ? isoHoursOffset(departureOffsetHours + transitHours - 1) : null;

  const progressPct =
    status === 'delivered'
      ? 100
      : status === 'in_transit'
        ? 38 + ((idx * 13) % 52)
        : status === 'delayed'
          ? 64
          : status === 'loading'
            ? 18
            : status === 'scheduled'
              ? 8
              : 0;

  const timeline = [
    {
      id: `tl-${id}-1`,
      timestamp: isoHoursOffset(departureOffsetHours - 6),
      status: 'queued' as ShipmentStatus,
      location: corridor.origin.city,
      note: 'Order received and validated in Waygrid TMS.',
    },
    ...(status !== 'queued'
      ? [
          {
            id: `tl-${id}-2`,
            timestamp: isoHoursOffset(departureOffsetHours - 2),
            status: 'scheduled' as ShipmentStatus,
            location: corridor.origin.city,
            note: `Assigned dock bay & carrier ${vehicle?.plate ?? 'TBD'}.`,
          },
        ]
      : []),
    ...(status === 'loading' || status === 'in_transit' || status === 'delayed' || status === 'delivered'
      ? [
          {
            id: `tl-${id}-3`,
            timestamp: scheduledDeparture,
            status: 'loading' as ShipmentStatus,
            location: corridor.origin.city,
            note: `${freightUnits.length} freight units scanned and sealed.`,
          },
        ]
      : []),
    ...(status === 'in_transit' || status === 'delayed' || status === 'delivered'
      ? [
          {
            id: `tl-${id}-4`,
            timestamp: isoHoursOffset(departureOffsetHours + 2),
            status: 'in_transit' as ShipmentStatus,
            location: `En route to ${corridor.destination.city}`,
            note: 'Departed origin terminal; GPS telemetry streaming.',
          },
        ]
      : []),
    ...(status === 'delayed'
      ? [
          {
            id: `tl-${id}-5`,
            timestamp: isoHoursOffset(departureOffsetHours + transitHours - 2),
            status: 'delayed' as ShipmentStatus,
            location: `Corridor checkpoint near ${corridor.destination.city}`,
            note: 'Delay reported: highway weather / customs inspection queue.',
          },
        ]
      : []),
    ...(status === 'delivered' && actualArrival
      ? [
          {
            id: `tl-${id}-6`,
            timestamp: actualArrival,
            status: 'delivered' as ShipmentStatus,
            location: corridor.destination.city,
            note: 'Delivered on schedule. Digital Proof of Delivery signed.',
          },
        ]
      : []),
  ];

  return {
    id,
    reference,
    customer: CUSTOMERS[idx % CUSTOMERS.length],
    status,
    origin: corridor.origin,
    destination: corridor.destination,
    region: corridor.region,
    vehicleId: vehicle?.id ?? null,
    vehiclePlate: vehicle?.plate ?? null,
    driverId: driver?.id ?? null,
    driverName: driver?.name ?? null,
    weightKg,
    distanceKm: corridor.distanceKm,
    revenueUsd,
    scheduledDeparture,
    estimatedArrival,
    actualArrival,
    progressPct,
    freightUnits,
    timeline,
    documents: [
      {
        id: `sdoc-${id}-bol`,
        name: `Bill of Lading ${reference}.pdf`,
        type: 'BOL',
        uploadedAt: scheduledDeparture,
        sizeKb: 248,
      },
      {
        id: `sdoc-${id}-pack`,
        name: `Packing List ${reference}.pdf`,
        type: 'Packing List',
        uploadedAt: scheduledDeparture,
        sizeKb: 164,
      },
      ...(status === 'delivered'
        ? [
            {
              id: `sdoc-${id}-pod`,
              name: `Signed POD ${reference}.pdf`,
              type: 'POD' as const,
              uploadedAt: actualArrival ?? estimatedArrival,
              sizeKb: 312,
            },
          ]
        : []),
    ],
    podSignedBy: status === 'delivered' ? 'Warehouse Dock Supervisor' : null,
    podSignedAt: actualArrival,
    notes:
      status === 'delayed'
        ? 'Priority customer notified of revised ETA window.'
        : 'Standard temperature & seal integrity verified.',
  };
});
