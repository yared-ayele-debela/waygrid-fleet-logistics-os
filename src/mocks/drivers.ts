import type { Driver, DriverAvailability, DriverViolation, HosDayEntry } from '@/types';
import { MOCK_DEPOTS } from './depots';

interface DriverSeed {
  id: string;
  name: string;
  region: 'EU' | 'US';
  depotIndex: number;
  licenseClass: Driver['licenseClass'];
  expiryOffsetDays: number;
  availability: DriverAvailability;
  score: number;
  onTimeRate: number;
  totalTrips: number;
  totalKm: number;
  assignedVehicleId: string | null;
  assignedVehiclePlate: string | null;
}

function isoOffsetDays(days: number): string {
  const d = new Date('2026-12-10T10:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function buildHosWeek(seedNum: number): HosDayEntry[] {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return days.map((day, idx) => {
    const isWeekend = idx >= 5;
    const baseDrive = isWeekend ? (seedNum + idx) % 4 : 6.5 + ((seedNum * 3 + idx * 2) % 40) / 10;
    const drivingHours = Math.min(10.5, Number(baseDrive.toFixed(1)));
    const onDutyHours = Number(Math.min(13.5, drivingHours + (isWeekend ? 1 : 2.1)).toFixed(1));
    const restHours = Number(Math.max(8, 24 - onDutyHours).toFixed(1));
    return {
      day,
      drivingHours,
      onDutyHours,
      restHours,
      limitHours: 11,
    };
  });
}

function buildViolations(id: string, score: number): DriverViolation[] {
  if (score >= 95) return [];
  const list: DriverViolation[] = [
    {
      id: `vio-${id}-1`,
      date: isoOffsetDays(-19),
      type: score < 84 ? 'HOS Exceeded' : 'Harsh Braking',
      severity: score < 84 ? 'high' : 'low',
      description:
        score < 84
          ? 'Exceeded 11h continuous driving limit by 28 minutes during interstate congestion.'
          : 'Hard deceleration event recorded on wet highway exit ramp.',
      resolved: score >= 88,
    },
  ];
  if (score < 87) {
    list.push({
      id: `vio-${id}-2`,
      date: isoOffsetDays(-42),
      type: 'Speeding',
      severity: 'medium',
      description: 'Maintained 94 km/h in 80 km/h commercial corridor for 4 minutes.',
      resolved: true,
    });
  }
  return list;
}

const DRIVER_SEEDS: DriverSeed[] = [
  { id: 'drv-01', name: 'Lucas Meyer', region: 'EU', depotIndex: 0, licenseClass: 'CE', expiryOffsetDays: 420, availability: 'driving', score: 96, onTimeRate: 98.4, totalTrips: 312, totalKm: 248400, assignedVehicleId: 'veh-01', assignedVehiclePlate: 'NL-482-HL' },
  { id: 'drv-02', name: 'Sander Bakker', region: 'EU', depotIndex: 0, licenseClass: 'CE', expiryOffsetDays: 19, availability: 'driving', score: 92, onTimeRate: 95.8, totalTrips: 268, totalKm: 198300, assignedVehicleId: 'veh-02', assignedVehiclePlate: 'NL-882-TR' },
  { id: 'drv-03', name: 'Anja Hoffmann', region: 'EU', depotIndex: 1, licenseClass: 'CE', expiryOffsetDays: 295, availability: 'on_duty', score: 98, onTimeRate: 99.1, totalTrips: 405, totalKm: 312500, assignedVehicleId: 'veh-03', assignedVehiclePlate: 'DE-409-HL' },
  { id: 'drv-04', name: 'Tobias Richter', region: 'EU', depotIndex: 1, licenseClass: 'C1E', expiryOffsetDays: -4, availability: 'off_duty', score: 82, onTimeRate: 89.2, totalTrips: 145, totalKm: 112600, assignedVehicleId: 'veh-04', assignedVehiclePlate: 'DE-771-HH' },
  { id: 'drv-05', name: 'Marek Kowalski', region: 'EU', depotIndex: 2, licenseClass: 'CE', expiryOffsetDays: 510, availability: 'driving', score: 95, onTimeRate: 97.0, totalTrips: 289, totalKm: 234900, assignedVehicleId: 'veh-05', assignedVehiclePlate: 'DE-912-MU' },
  { id: 'drv-06', name: 'Claire Dubois', region: 'EU', depotIndex: 2, licenseClass: 'CE', expiryOffsetDays: 26, availability: 'available', score: 94, onTimeRate: 96.4, totalTrips: 224, totalKm: 184200, assignedVehicleId: 'veh-06', assignedVehiclePlate: 'FR-304-HL' },
  { id: 'drv-07', name: 'Matteo Conti', region: 'EU', depotIndex: 2, licenseClass: 'CE', expiryOffsetDays: 184, availability: 'driving', score: 91, onTimeRate: 94.3, totalTrips: 196, totalKm: 162100, assignedVehicleId: 'veh-07', assignedVehiclePlate: 'IT-558-MI' },
  { id: 'drv-08', name: 'Pieter Vermeer', region: 'EU', depotIndex: 0, licenseClass: 'C1E', expiryOffsetDays: 630, availability: 'available', score: 97, onTimeRate: 98.7, totalTrips: 341, totalKm: 265000, assignedVehicleId: 'veh-08', assignedVehiclePlate: 'NL-119-BX' },
  { id: 'drv-09', name: 'Stefan Novak', region: 'EU', depotIndex: 1, licenseClass: 'CE', expiryOffsetDays: 112, availability: 'on_duty', score: 86, onTimeRate: 91.5, totalTrips: 173, totalKm: 140800, assignedVehicleId: 'veh-09', assignedVehiclePlate: 'PL-640-WR' },
  { id: 'drv-10', name: 'Elena Popescu', region: 'EU', depotIndex: 0, licenseClass: 'CE', expiryOffsetDays: 365, availability: 'driving', score: 93, onTimeRate: 96.1, totalTrips: 218, totalKm: 177500, assignedVehicleId: 'veh-10', assignedVehiclePlate: 'BE-205-AN' },
  { id: 'drv-11', name: 'Henrik Solberg', region: 'EU', depotIndex: 1, licenseClass: 'CE', expiryOffsetDays: 12, availability: 'on_leave', score: 89, onTimeRate: 93.0, totalTrips: 159, totalKm: 129000, assignedVehicleId: null, assignedVehiclePlate: null },
  { id: 'drv-12', name: 'Marcus Vance', region: 'US', depotIndex: 3, licenseClass: 'CDL-A', expiryOffsetDays: 14, availability: 'driving', score: 95, onTimeRate: 97.6, totalTrips: 388, totalKm: 412000, assignedVehicleId: 'veh-17', assignedVehiclePlate: 'US-IL-4402' },
  { id: 'drv-13', name: 'Derrick Holloway', region: 'US', depotIndex: 3, licenseClass: 'CDL-A', expiryOffsetDays: 380, availability: 'driving', score: 90, onTimeRate: 94.1, totalTrips: 274, totalKm: 295400, assignedVehicleId: 'veh-18', assignedVehiclePlate: 'US-IL-7821' },
  { id: 'drv-14', name: 'Sofia Ramirez', region: 'US', depotIndex: 4, licenseClass: 'CDL-A', expiryOffsetDays: 495, availability: 'on_duty', score: 99, onTimeRate: 99.4, totalTrips: 430, totalKm: 468000, assignedVehicleId: 'veh-19', assignedVehiclePlate: 'US-TX-9041' },
  { id: 'drv-15', name: 'Caleb Dawson', region: 'US', depotIndex: 4, licenseClass: 'CDL-A', expiryOffsetDays: 245, availability: 'driving', score: 84, onTimeRate: 90.3, totalTrips: 162, totalKm: 189300, assignedVehicleId: 'veh-20', assignedVehiclePlate: 'US-TX-3318' },
  { id: 'drv-16', name: 'Jordan Brooks', region: 'US', depotIndex: 5, licenseClass: 'CDL-B', expiryOffsetDays: 310, availability: 'available', score: 93, onTimeRate: 95.9, totalTrips: 247, totalKm: 258900, assignedVehicleId: 'veh-21', assignedVehiclePlate: 'US-GA-6150' },
  { id: 'drv-17', name: 'Tanya Kowalczyk', region: 'US', depotIndex: 3, licenseClass: 'CDL-A', expiryOffsetDays: -11, availability: 'off_duty', score: 81, onTimeRate: 88.7, totalTrips: 138, totalKm: 152000, assignedVehicleId: 'veh-22', assignedVehiclePlate: 'US-IL-5093' },
  { id: 'drv-18', name: 'Anthony Russo', region: 'US', depotIndex: 5, licenseClass: 'CDL-A', expiryOffsetDays: 540, availability: 'driving', score: 96, onTimeRate: 98.1, totalTrips: 356, totalKm: 391200, assignedVehicleId: 'veh-23', assignedVehiclePlate: 'US-GA-8842' },
  { id: 'drv-19', name: 'Nadia Okafor', region: 'US', depotIndex: 4, licenseClass: 'CDL-A', expiryOffsetDays: 22, availability: 'available', score: 94, onTimeRate: 96.8, totalTrips: 291, totalKm: 318700, assignedVehicleId: 'veh-24', assignedVehiclePlate: 'US-TX-1194' },
  { id: 'drv-20', name: 'Logan McAllister', region: 'US', depotIndex: 3, licenseClass: 'CDL-B', expiryOffsetDays: 410, availability: 'driving', score: 88, onTimeRate: 92.6, totalTrips: 204, totalKm: 216500, assignedVehicleId: 'veh-25', assignedVehiclePlate: 'US-OH-7740' },
  { id: 'drv-21', name: 'Grace Chen', region: 'US', depotIndex: 5, licenseClass: 'CDL-A', expiryOffsetDays: 270, availability: 'on_duty', score: 97, onTimeRate: 98.9, totalTrips: 319, totalKm: 344100, assignedVehicleId: 'veh-26', assignedVehiclePlate: 'US-GA-2287' },
  { id: 'drv-22', name: 'Owen Gallagher', region: 'EU', depotIndex: 0, licenseClass: 'CE', expiryOffsetDays: 195, availability: 'available', score: 91, onTimeRate: 95.0, totalTrips: 185, totalKm: 154200, assignedVehicleId: null, assignedVehiclePlate: null },
];

export const MOCK_DRIVERS: Driver[] = DRIVER_SEEDS.map((seed, index) => {
  const depot = MOCK_DEPOTS[seed.depotIndex];
  const parts = seed.name.split(' ');
  const initials = `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  const slug = seed.name.toLowerCase().replace(/\s+/g, '.');
  return {
    id: seed.id,
    name: seed.name,
    email: `${slug}@haulora.io`,
    phone:
      seed.region === 'EU'
        ? `+${31 + (index % 18)} 6 ${String(41000000 + index * 138421).slice(0, 8)}`
        : `+1 (${312 + (index % 50) * 7}) 555-${String(1200 + index * 37).slice(0, 4)}`,
    avatarInitials: initials,
    licenseNumber:
      seed.region === 'EU'
        ? `EU-${depot.code.slice(0, 2)}-${482010 + index * 193}`
        : `US-${depot.code.slice(0, 2)}-${994100 + index * 271}`,
    licenseClass: seed.licenseClass,
    licenseExpiry: isoOffsetDays(seed.expiryOffsetDays),
    availability: seed.availability,
    performanceScore: seed.score,
    onTimeRate: seed.onTimeRate,
    totalTrips: seed.totalTrips,
    totalKm: seed.totalKm,
    assignedVehicleId: seed.assignedVehicleId,
    assignedVehiclePlate: seed.assignedVehiclePlate,
    depotId: depot.id,
    depotName: depot.name,
    region: seed.region,
    violations: buildViolations(seed.id, seed.score),
    hosWeekly: buildHosWeek(index + 1),
  };
});
