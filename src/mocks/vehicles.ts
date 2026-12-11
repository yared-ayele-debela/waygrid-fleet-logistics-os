import type { Vehicle, VehicleDocument, VehicleStatus, VehicleType } from '@/types';
import { MOCK_DEPOTS } from './depots';
import { MOCK_DRIVERS } from './drivers';

interface VehicleBlueprint {
  plate: string;
  make: string;
  model: string;
  year: number;
  type: VehicleType;
  capacityKg: number;
  volumeM3: number;
  status: VehicleStatus;
  depotIndex: number;
  odometerKm: number;
  fuelType: Vehicle['fuelType'];
  lat: number;
  lng: number;
  speedKmh: number;
}

function isoDaysFromNow(days: number): string {
  const d = new Date('2026-12-10T10:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function createVehicleDocuments(id: string, idx: number): VehicleDocument[] {
  const insOffset = idx % 7 === 0 ? -5 : idx % 4 === 0 ? 18 : 210 + idx * 5;
  const inspOffset = idx % 6 === 0 ? 11 : 140 + idx * 4;
  return [
    {
      id: `doc-${id}-reg`,
      name: 'Commercial Vehicle Registration',
      category: 'Registration',
      fileName: `${id}_registration_2026.pdf`,
      uploadedAt: '2026-01-14',
      expiresAt: isoDaysFromNow(320),
    },
    {
      id: `doc-${id}-ins`,
      name: 'Fleet Liability & Cargo Insurance',
      category: 'Insurance',
      fileName: `${id}_insurance_policy.pdf`,
      uploadedAt: '2026-02-02',
      expiresAt: isoDaysFromNow(insOffset),
    },
    {
      id: `doc-${id}-insp`,
      name: 'Annual DOT / TÜV Safety Inspection',
      category: 'Inspection',
      fileName: `${id}_safety_cert.pdf`,
      uploadedAt: '2026-03-19',
      expiresAt: isoDaysFromNow(inspOffset),
    },
    {
      id: `doc-${id}-emi`,
      name: 'Euro-6 / EPA Emission Compliance',
      category: 'Emission Cert',
      fileName: `${id}_emission_compliance.pdf`,
      uploadedAt: '2026-04-08',
      expiresAt: isoDaysFromNow(260),
    },
  ];
}

const BLUEPRINTS: VehicleBlueprint[] = [
  // 16 EU Vehicles
  { plate: 'NL-482-HL', make: 'Volvo', model: 'FH16 Aero 750', year: 2025, type: 'Semi-Truck', capacityKg: 26000, volumeM3: 88, status: 'in_transit', depotIndex: 0, odometerKm: 142850, fuelType: 'Diesel', lat: 52.14, lng: 7.42, speedKmh: 84 },
  { plate: 'NL-882-TR', make: 'Scania', model: 'R500 Super', year: 2024, type: 'Refrigerated', capacityKg: 24000, volumeM3: 82, status: 'in_transit', depotIndex: 0, odometerKm: 186420, fuelType: 'Diesel', lat: 51.22, lng: 5.89, speedKmh: 79 },
  { plate: 'DE-409-HL', make: 'Mercedes-Benz', model: 'Actros L 1853', year: 2025, type: 'Semi-Truck', capacityKg: 26000, volumeM3: 90, status: 'loading', depotIndex: 1, odometerKm: 98340, fuelType: 'Diesel', lat: 53.55, lng: 9.99, speedKmh: 0 },
  { plate: 'DE-771-HH', make: 'DAF', model: 'XG+ 530', year: 2023, type: 'Box Truck', capacityKg: 14500, volumeM3: 54, status: 'maintenance', depotIndex: 1, odometerKm: 231900, fuelType: 'Diesel', lat: 53.56, lng: 10.02, speedKmh: 0 },
  { plate: 'DE-912-MU', make: 'MAN', model: 'TGX 18.510', year: 2024, type: 'Semi-Truck', capacityKg: 25500, volumeM3: 86, status: 'in_transit', depotIndex: 2, odometerKm: 164120, fuelType: 'LNG', lat: 47.26, lng: 11.4, speedKmh: 81 },
  { plate: 'FR-304-HL', make: 'Renault', model: 'T High 480', year: 2024, type: 'Refrigerated', capacityKg: 23500, volumeM3: 80, status: 'active', depotIndex: 2, odometerKm: 118500, fuelType: 'Diesel', lat: 48.57, lng: 7.75, speedKmh: 76 },
  { plate: 'IT-558-MI', make: 'Iveco', model: 'S-Way 570', year: 2023, type: 'Flatbed', capacityKg: 25000, volumeM3: 72, status: 'in_transit', depotIndex: 2, odometerKm: 209750, fuelType: 'LNG', lat: 45.46, lng: 9.19, speedKmh: 82 },
  { plate: 'NL-119-BX', make: 'Volvo', model: 'FM Electric', year: 2025, type: 'Box Truck', capacityKg: 12000, volumeM3: 48, status: 'active', depotIndex: 0, odometerKm: 41200, fuelType: 'Electric', lat: 52.07, lng: 4.3, speedKmh: 62 },
  { plate: 'PL-640-WR', make: 'Scania', model: 'S540 V8', year: 2024, type: 'Semi-Truck', capacityKg: 26000, volumeM3: 88, status: 'loading', depotIndex: 1, odometerKm: 175600, fuelType: 'Diesel', lat: 52.4, lng: 16.92, speedKmh: 0 },
  { plate: 'BE-205-AN', make: 'DAF', model: 'XF 480', year: 2023, type: 'Tanker', capacityKg: 28000, volumeM3: 42, status: 'in_transit', depotIndex: 0, odometerKm: 248300, fuelType: 'Diesel', lat: 51.21, lng: 4.4, speedKmh: 78 },
  { plate: 'NL-731-EV', make: 'Mercedes-Benz', model: 'eActros 600', year: 2025, type: 'Semi-Truck', capacityKg: 22000, volumeM3: 84, status: 'active', depotIndex: 0, odometerKm: 32900, fuelType: 'Electric', lat: 51.92, lng: 4.49, speedKmh: 68 },
  { plate: 'DE-508-BE', make: 'MAN', model: 'TGM 18.290', year: 2022, type: 'Box Truck', capacityKg: 11500, volumeM3: 45, status: 'idle', depotIndex: 1, odometerKm: 289400, fuelType: 'Diesel', lat: 52.52, lng: 13.4, speedKmh: 0 },
  { plate: 'AT-842-VI', make: 'Volvo', model: 'FH 500 I-Save', year: 2024, type: 'Refrigerated', capacityKg: 24000, volumeM3: 82, status: 'in_transit', depotIndex: 2, odometerKm: 152300, fuelType: 'Diesel', lat: 48.2, lng: 16.37, speedKmh: 85 },
  { plate: 'DE-114-FR', make: 'Mercedes-Benz', model: 'eSprinter Pro', year: 2025, type: 'Sprinter Van', capacityKg: 3500, volumeM3: 15, status: 'active', depotIndex: 2, odometerKm: 28400, fuelType: 'Electric', lat: 50.11, lng: 8.68, speedKmh: 58 },
  { plate: 'NL-905-RT', make: 'Scania', model: 'P360 Hybrid', year: 2023, type: 'Box Truck', capacityKg: 13500, volumeM3: 52, status: 'out_of_service', depotIndex: 0, odometerKm: 318200, fuelType: 'Hybrid', lat: 51.91, lng: 4.45, speedKmh: 0 },
  { plate: 'DE-629-HB', make: 'DAF', model: 'XD 410', year: 2024, type: 'Flatbed', capacityKg: 21000, volumeM3: 68, status: 'idle', depotIndex: 1, odometerKm: 134700, fuelType: 'Diesel', lat: 53.07, lng: 8.8, speedKmh: 0 },

  // 16 US Vehicles
  { plate: 'US-IL-4402', make: 'Freightliner', model: 'Cascadia 126', year: 2025, type: 'Semi-Truck', capacityKg: 27000, volumeM3: 96, status: 'in_transit', depotIndex: 3, odometerKm: 194500, fuelType: 'Diesel', lat: 39.78, lng: -89.65, speedKmh: 102 },
  { plate: 'US-IL-7821', make: 'Kenworth', model: 'T680 Next Gen', year: 2024, type: 'Refrigerated', capacityKg: 25000, volumeM3: 90, status: 'in_transit', depotIndex: 3, odometerKm: 228900, fuelType: 'Diesel', lat: 41.49, lng: -81.69, speedKmh: 98 },
  { plate: 'US-TX-9041', make: 'Peterbilt', model: '579 UltraLoft', year: 2025, type: 'Semi-Truck', capacityKg: 27000, volumeM3: 96, status: 'loading', depotIndex: 4, odometerKm: 121400, fuelType: 'Diesel', lat: 32.78, lng: -96.8, speedKmh: 0 },
  { plate: 'US-TX-3318', make: 'Volvo', model: 'VNL 860', year: 2024, type: 'Flatbed', capacityKg: 26000, volumeM3: 78, status: 'in_transit', depotIndex: 4, odometerKm: 264100, fuelType: 'Diesel', lat: 30.26, lng: -97.74, speedKmh: 96 },
  { plate: 'US-GA-6150', make: 'Freightliner', model: 'eCascadia', year: 2025, type: 'Semi-Truck', capacityKg: 23000, volumeM3: 88, status: 'active', depotIndex: 5, odometerKm: 56200, fuelType: 'Electric', lat: 33.75, lng: -84.39, speedKmh: 88 },
  { plate: 'US-IL-5093', make: 'International', model: 'LT Series S13', year: 2023, type: 'Semi-Truck', capacityKg: 26500, volumeM3: 94, status: 'maintenance', depotIndex: 3, odometerKm: 342800, fuelType: 'Diesel', lat: 41.88, lng: -87.63, speedKmh: 0 },
  { plate: 'US-GA-8842', make: 'Kenworth', model: 'T880 Tanker', year: 2024, type: 'Tanker', capacityKg: 29000, volumeM3: 46, status: 'in_transit', depotIndex: 5, odometerKm: 187300, fuelType: 'Diesel', lat: 35.22, lng: -80.84, speedKmh: 94 },
  { plate: 'US-TX-1194', make: 'Mack', model: 'Anthem 64T', year: 2024, type: 'Semi-Truck', capacityKg: 26500, volumeM3: 92, status: 'active', depotIndex: 4, odometerKm: 173600, fuelType: 'Diesel', lat: 29.76, lng: -95.36, speedKmh: 91 },
  { plate: 'US-OH-7740', make: 'Freightliner', model: 'M2 106 Plus', year: 2023, type: 'Box Truck', capacityKg: 14000, volumeM3: 56, status: 'in_transit', depotIndex: 3, odometerKm: 215400, fuelType: 'Diesel', lat: 39.96, lng: -82.99, speedKmh: 86 },
  { plate: 'US-GA-2287', make: 'Peterbilt', model: '579 EV', year: 2025, type: 'Refrigerated', capacityKg: 23500, volumeM3: 86, status: 'loading', depotIndex: 5, odometerKm: 48900, fuelType: 'Electric', lat: 33.74, lng: -84.38, speedKmh: 0 },
  { plate: 'US-CA-9910', make: 'Volvo', model: 'VNR Electric', year: 2025, type: 'Box Truck', capacityKg: 13000, volumeM3: 52, status: 'active', depotIndex: 4, odometerKm: 39100, fuelType: 'Electric', lat: 34.05, lng: -118.24, speedKmh: 74 },
  { plate: 'US-NY-4521', make: 'Ford', model: 'E-Transit Cargo', year: 2025, type: 'Sprinter Van', capacityKg: 3800, volumeM3: 16, status: 'active', depotIndex: 3, odometerKm: 24800, fuelType: 'Electric', lat: 40.71, lng: -74.0, speedKmh: 52 },
  { plate: 'US-TX-6620', make: 'Kenworth', model: 'T680 Sleeper', year: 2023, type: 'Semi-Truck', capacityKg: 27000, volumeM3: 96, status: 'idle', depotIndex: 4, odometerKm: 298500, fuelType: 'Diesel', lat: 32.75, lng: -97.33, speedKmh: 0 },
  { plate: 'US-GA-3109', make: 'Western Star', model: '57X Aero', year: 2024, type: 'Flatbed', capacityKg: 26000, volumeM3: 76, status: 'in_transit', depotIndex: 5, odometerKm: 169200, fuelType: 'Diesel', lat: 32.08, lng: -81.09, speedKmh: 95 },
  { plate: 'US-IL-8314', make: 'Freightliner', model: 'Cascadia 116', year: 2022, type: 'Refrigerated', capacityKg: 24500, volumeM3: 88, status: 'maintenance', depotIndex: 3, odometerKm: 378100, fuelType: 'Diesel', lat: 41.89, lng: -87.64, speedKmh: 0 },
  { plate: 'US-TX-5408', make: 'Peterbilt', model: '567 Heavy', year: 2024, type: 'Tanker', capacityKg: 29500, volumeM3: 48, status: 'active', depotIndex: 4, odometerKm: 141900, fuelType: 'LNG', lat: 31.54, lng: -97.14, speedKmh: 89 },
];

export const MOCK_VEHICLES: Vehicle[] = BLUEPRINTS.map((bp, idx) => {
  const id = `veh-${String(idx + 1).padStart(2, '0')}`;
  const depot = MOCK_DEPOTS[bp.depotIndex];
  const driver = MOCK_DRIVERS.find((d) => d.assignedVehicleId === id) ?? null;
  const serviceInterval = 30000;
  const nextServiceKm =
    Math.ceil(bp.odometerKm / serviceInterval) * serviceInterval +
    (idx % 5 === 0 ? -450 : 2800);
  const serviceDaysOffset = idx % 6 === 0 ? 5 : idx % 5 === 0 ? -3 : 24 + (idx % 45);

  return {
    id,
    plate: bp.plate,
    vin: `HL${bp.year}${depot.code.slice(0, 2)}${String(1048290 + idx * 7919).slice(0, 9)}`,
    model: bp.model,
    make: bp.make,
    year: bp.year,
    type: bp.type,
    capacityKg: bp.capacityKg,
    volumeM3: bp.volumeM3,
    status: bp.status,
    driverId: driver?.id ?? null,
    driverName: driver?.name ?? null,
    depotId: depot.id,
    depotName: depot.name,
    odometerKm: bp.odometerKm,
    nextServiceKm,
    nextServiceDate: isoDaysFromNow(serviceDaysOffset),
    fuelType: bp.fuelType,
    region: depot.region,
    documents: createVehicleDocuments(id, idx),
    telemetry: {
      speedKmh: bp.speedKmh,
      fuelLevelPct: bp.status === 'maintenance' ? 42 : 38 + ((idx * 17) % 58),
      engineTempC: bp.speedKmh > 0 ? 84 + (idx % 11) : 34 + (idx % 8),
      batteryVolts: bp.fuelType === 'Electric' ? 398.4 : Number((24.1 + (idx % 7) * 0.1).toFixed(1)),
      tirePressurePsi: 102 + (idx % 9),
      lat: bp.lat,
      lng: bp.lng,
      heading: (idx * 47) % 360,
      updatedAt: '2026-12-10T22:15:00Z',
    },
  };
});
