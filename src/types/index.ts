export type UserRole = 'admin' | 'dispatcher' | 'driver' | 'fleet_manager';

export type Permission =
  | 'dashboard:view'
  | 'fleet:view'
  | 'fleet:write'
  | 'fleet:delete'
  | 'drivers:view'
  | 'drivers:write'
  | 'transportations:view'
  | 'transportations:write'
  | 'trucks:view'
  | 'load_planning:view'
  | 'load_planning:write'
  | 'dispatch:view'
  | 'dispatch:assign'
  | 'tracking:view'
  | 'maintenance:view'
  | 'maintenance:write'
  | 'fuel:view'
  | 'fuel:write'
  | 'reports:view'
  | 'reports:export'
  | 'settings:view'
  | 'settings:write';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarInitials: string;
  depotId: string;
  phone: string;
  status: 'active' | 'invited' | 'suspended';
}

export type VehicleType =
  | 'Semi-Truck'
  | 'Box Truck'
  | 'Refrigerated'
  | 'Flatbed'
  | 'Tanker'
  | 'Sprinter Van';

export type VehicleStatus =
  | 'active'
  | 'in_transit'
  | 'loading'
  | 'idle'
  | 'maintenance'
  | 'out_of_service';

export interface VehicleDocument {
  id: string;
  name: string;
  category: 'Registration' | 'Insurance' | 'Inspection' | 'Hazmat Permit' | 'Emission Cert';
  fileName: string;
  uploadedAt: string;
  expiresAt: string;
}

export interface VehicleTelemetry {
  speedKmh: number;
  fuelLevelPct: number;
  engineTempC: number;
  batteryVolts: number;
  tirePressurePsi: number;
  lat: number;
  lng: number;
  heading: number;
  updatedAt: string;
}

export interface Vehicle {
  id: string;
  plate: string;
  vin: string;
  model: string;
  make: string;
  year: number;
  type: VehicleType;
  capacityKg: number;
  volumeM3: number;
  status: VehicleStatus;
  driverId: string | null;
  driverName: string | null;
  depotId: string;
  depotName: string;
  odometerKm: number;
  nextServiceKm: number;
  nextServiceDate: string;
  fuelType: 'Diesel' | 'Electric' | 'LNG' | 'Hybrid';
  region: 'EU' | 'US';
  documents: VehicleDocument[];
  telemetry: VehicleTelemetry;
}

export type DriverAvailability = 'available' | 'on_duty' | 'driving' | 'off_duty' | 'on_leave';

export interface DriverViolation {
  id: string;
  date: string;
  type: 'Speeding' | 'HOS Exceeded' | 'Harsh Braking' | 'Idling' | 'Inspection Defect';
  severity: 'low' | 'medium' | 'high';
  description: string;
  resolved: boolean;
}

export interface HosDayEntry {
  day: string;
  drivingHours: number;
  onDutyHours: number;
  restHours: number;
  limitHours: number;
}

export interface Driver {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarInitials: string;
  licenseNumber: string;
  licenseClass: 'CDL-A' | 'CDL-B' | 'CE' | 'C1E';
  licenseExpiry: string;
  availability: DriverAvailability;
  performanceScore: number;
  onTimeRate: number;
  totalTrips: number;
  totalKm: number;
  assignedVehicleId: string | null;
  assignedVehiclePlate: string | null;
  depotId: string;
  depotName: string;
  region: 'EU' | 'US';
  violations: DriverViolation[];
  hosWeekly: HosDayEntry[];
}

export type ShipmentStatus =
  | 'queued'
  | 'scheduled'
  | 'loading'
  | 'in_transit'
  | 'delivered'
  | 'delayed';

export interface FreightUnit {
  id: string;
  code: string;
  name: string;
  category: 'Pallet' | 'Crate' | 'Container' | 'Drum' | 'Cold Box';
  weightKg: number;
  volumeM3: number;
  dimensionsCm: string;
  fragile: boolean;
  temperatureControlled: boolean;
  priority: 'standard' | 'express' | 'critical';
  shipmentId?: string;
  bayId?: string | null;
  color: string;
}

export interface ShipmentTimelineEvent {
  id: string;
  timestamp: string;
  status: ShipmentStatus;
  location: string;
  note: string;
}

export interface ShipmentDocument {
  id: string;
  name: string;
  type: 'BOL' | 'POD' | 'Customs' | 'Invoice' | 'Packing List';
  uploadedAt: string;
  sizeKb: number;
}

export interface LocationPoint {
  city: string;
  country: string;
  address: string;
  lat: number;
  lng: number;
}

export interface Shipment {
  id: string;
  reference: string;
  customer: string;
  status: ShipmentStatus;
  origin: LocationPoint;
  destination: LocationPoint;
  region: 'EU' | 'US';
  vehicleId: string | null;
  vehiclePlate: string | null;
  driverId: string | null;
  driverName: string | null;
  weightKg: number;
  distanceKm: number;
  revenueUsd: number;
  scheduledDeparture: string;
  estimatedArrival: string;
  actualArrival: string | null;
  progressPct: number;
  freightUnits: FreightUnit[];
  freightUnitsCount?: number;
  timeline: ShipmentTimelineEvent[];
  documents: ShipmentDocument[];
  podSignedBy: string | null;
  podSignedAt: string | null;
  notes: string;
}

export interface TruckBay {
  id: string;
  label: string;
  row: 0 | 1;
  col: number;
  maxWeightKg: number;
  maxVolumeM3: number;
  unitIds: string[];
}

export interface LoadPlan {
  id: string;
  name: string;
  vehicleId: string;
  vehiclePlate: string;
  maxCapacityKg: number;
  bays: TruckBay[];
  unassignedUnits: FreightUnit[];
  unitsById: Record<string, FreightUnit>;
  updatedAt: string;
}

export type DispatchStatus = 'unassigned' | 'assigned' | 'en_route' | 'completed';

export interface DispatchJob {
  id: string;
  shipmentId: string;
  reference: string;
  customer: string;
  originCity: string;
  destinationCity: string;
  status: DispatchStatus;
  priority: 'standard' | 'express' | 'critical';
  vehicleId: string | null;
  vehiclePlate: string | null;
  driverId: string | null;
  driverName: string | null;
  departureWindow: string;
  weightKg: number;
  lastSentToDriverAt: string | null;
  conflictReason: string | null;
}

export interface Geofence {
  id: string;
  name: string;
  type: 'depot' | 'warehouse' | 'restricted' | 'customer';
  lat: number;
  lng: number;
  radiusMeters: number;
  color: string;
}

export interface RoutePlaybackPoint {
  timestamp: string;
  lat: number;
  lng: number;
  speedKmh: number;
  status: string;
}

export type WorkOrderStatus = 'open' | 'in_progress' | 'done';
export type WorkOrderPriority = 'low' | 'medium' | 'high' | 'critical';

export interface MaintenanceOrder {
  id: string;
  code: string;
  vehicleId: string;
  vehiclePlate: string;
  title: string;
  category: 'Engine' | 'Brakes' | 'Tires' | 'Electrical' | 'Preventive' | 'Refrigeration';
  status: WorkOrderStatus;
  priority: WorkOrderPriority;
  scheduledDate: string;
  completedDate: string | null;
  costUsd: number;
  vendor: string;
  mechanic: string;
  odometerKm: number;
  notes: string;
}

export interface ServiceReminder {
  id: string;
  vehicleId: string;
  vehiclePlate: string;
  serviceType: string;
  dueKm: number;
  currentKm: number;
  dueDate: string;
  severity: 'ok' | 'due_soon' | 'overdue';
}

export interface FuelEntry {
  id: string;
  vehicleId: string;
  vehiclePlate: string;
  driverId: string;
  driverName: string;
  date: string;
  station: string;
  city: string;
  liters: number;
  pricePerLiterUsd: number;
  totalCostUsd: number;
  odometerKm: number;
  kmSinceLastFill: number;
  litersPer100Km: number;
  costPerKmUsd: number;
  anomaly: boolean;
  anomalyReason: string | null;
}

export interface AlertItem {
  id: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'critical';
  category: 'delay' | 'maintenance' | 'fuel' | 'document' | 'geofence';
  entityId: string;
  entityLabel: string;
  createdAt: string;
  read: boolean;
}

export interface ActivityEvent {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
  type: 'shipment' | 'dispatch' | 'maintenance' | 'fuel' | 'driver';
}

export interface Depot {
  id: string;
  name: string;
  code: string;
  city: string;
  country: string;
  region: 'EU' | 'US';
  lat: number;
  lng: number;
  capacityTrucks: number;
  activeTrucks: number;
  managerName: string;
}

export interface NotificationRule {
  id: string;
  name: string;
  event: string;
  channels: {
    email: boolean;
    sms: boolean;
    inApp: boolean;
  };
  enabled: boolean;
}

export interface CompanySettings {
  companyName: string;
  legalEntity: string;
  taxId: string;
  hqAddress: string;
  timezone: string;
  defaultCurrency: 'USD' | 'EUR' | 'GBP';
  distanceUnit: 'km' | 'mi';
  weightUnit: 'kg' | 'lb';
}

export interface DateRange {
  from: string;
  to: string;
  label?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
