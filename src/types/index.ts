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
  | 'geofences:manage'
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
  hasFile?: boolean;
  fileUrl?: string | null;
  downloadUrl?: string | null;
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
  hasFile?: boolean;
  fileUrl?: string | null;
  downloadUrl?: string | null;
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
  publicId?: string;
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
  podSignatureUrl?: string | null;
  podPhotoUrl?: string | null;
  podNotes?: string | null;
  trackingToken?: string | null;
  trackingViewCount?: number;
  notes: string;
}

export interface TruckBay {
  id: string;
  label: string;
  row: number;
  col: number;
  maxWeightKg: number;
  maxVolumeM3: number;
  unitIds: string[];
}

export interface BayLayoutMeta {
  id: string;
  name: string;
  rows: number;
  cols: number;
}

export type LoadPlanStatus = 'planning' | 'loaded';

export interface LoadPlan {
  id: string;
  name: string;
  vehicleId: string;
  vehiclePlate: string;
  status: LoadPlanStatus;
  loadedAt: string | null;
  layout?: BayLayoutMeta | null;
  maxCapacityKg: number;
  bays: TruckBay[];
  unassignedUnits: FreightUnit[];
  unitsById: Record<string, FreightUnit>;
  updatedAt: string;
}

export interface LoadPlanBalance {
  loadPlanId: string;
  publicId: string;
  code: string;
  totalWeightKg: number;
  vehicleCapacityKg: number;
  capacityUsedPercent: number;
  leftRightBalance: {
    leftKg: number;
    rightKg: number;
    leftPercent: number;
    rightPercent: number;
  };
  frontRearBalance: {
    frontKg: number;
    rearKg: number;
    frontPercent: number;
    rearPercent: number;
  };
  isBalanced: boolean;
  warnings: string[];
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

export interface MaintenanceSchedule {
  id: string;
  publicId?: string;
  vehicleId: string;
  vehiclePlate: string;
  vehicleOdometerKm: number;
  type: string;
  intervalKm: number;
  intervalDays: number;
  lastDoneAt: string | null;
  lastDoneOdometerKm: number;
  nextDueAt: string | null;
  nextDueKm: number;
  remainingKm: number | null;
  daysRemaining: number | null;
  severity: 'ok' | 'due_soon' | 'overdue';
}

export interface MaintenanceCalendarEvent {
  id: string;
  source: 'work_order' | 'schedule';
  title: string;
  code: string | null;
  vehiclePlate: string;
  status: string;
  date: string;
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
  ruleIds?: string[];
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

export type ShipmentStopType = 'pickup' | 'waypoint' | 'customs' | 'rest' | 'delivery';
export type ShipmentStopStatus =
  | 'pending'
  | 'approaching'
  | 'arrived'
  | 'completed'
  | 'delayed'
  | 'skipped';

export interface ShipmentStop {
  id: string;
  publicId: string;
  shipmentId?: string;
  sequence: number;
  type: ShipmentStopType;
  locationId?: string | null;
  name: string;
  address: string | null;
  city: string | null;
  country: string | null;
  lat: number | null;
  lng: number | null;
  status: ShipmentStopStatus;
  plannedArrivalAt: string | null;
  plannedDepartureAt: string | null;
  actualArrivalAt: string | null;
  actualDepartureAt: string | null;
  notes: string | null;
}

export interface ShipmentTrackingLink {
  id: string;
  publicId: string;
  shipmentId: string;
  token: string;
  shareUrl: string;
  isActive: boolean;
  isAccessible: boolean;
  allowDocuments: boolean;
  expiresAt: string | null;
  revokedAt: string | null;
  viewCount: number;
  lastViewedAt: string | null;
  createdAt: string | null;
}

export type ShipmentNotificationChannel = 'email' | 'sms' | 'webhook';
export type ShipmentNotificationEvent = 'pickup' | 'delay' | 'delivery';

export interface ShipmentNotificationSubscription {
  id: string;
  publicId: string;
  shipmentId: string;
  channel: ShipmentNotificationChannel;
  recipient: string;
  recipientName: string | null;
  hasWebhookSecret: boolean;
  events: ShipmentNotificationEvent[];
  enabled: boolean;
  createdAt: string | null;
}

export interface ShipmentNotificationLog {
  id: string;
  publicId: string;
  shipmentId: string;
  subscriptionId: string | null;
  event: ShipmentNotificationEvent | 'test';
  channel: ShipmentNotificationChannel;
  recipient: string;
  status: 'queued' | 'sent' | 'failed';
  responseCode: number | null;
  responseBody: string | null;
  sentAt: string | null;
  createdAt: string | null;
}

export interface ShipmentTrackingPortalOverview {
  trackingLink: ShipmentTrackingLink | null;
  stops: ShipmentStop[];
  subscriptions: ShipmentNotificationSubscription[];
  notificationLogs: ShipmentNotificationLog[];
}

export interface PublicTrackingDocument {
  publicId: string;
  name: string;
  type: string;
  sizeKb: number;
  hasFile: boolean;
  uploadedAt: string | null;
  downloadUrl: string | null;
}

export interface PublicTrackingPayload {
  token: string;
  carrier: {
    companyName: string;
    distanceUnit: 'km' | 'mi';
    weightUnit: 'kg' | 'lb';
  };
  shipment: {
    reference: string;
    customerName: string;
    status: ShipmentStatus | 'cancelled';
    progressPercent: number;
    distanceKm: number;
    remainingKm: number;
    scheduledStart: string | null;
    scheduledEnd: string | null;
    actualStart: string | null;
    actualEnd: string | null;
    eta: string | null;
    etaStatus: 'on_time' | 'delayed' | 'delivered' | 'scheduled';
    origin: {
      name: string;
      address: string;
      city: string;
      country: string;
      region: string;
      lat: number;
      lng: number;
    } | null;
    destination: {
      name: string;
      address: string;
      city: string;
      country: string;
      region: string;
      lat: number;
      lng: number;
    } | null;
    vehicle: {
      plate: string;
      make: string;
      model: string;
      type: string;
    } | null;
    driverDisplayName: string | null;
    totalWeightKg: number;
    totalPallets: number;
    freightUnitsCount: number;
  };
  liveLocation: {
    lat: number;
    lng: number;
    speedKmh: number;
    heading: number;
    recordedAt: string | null;
    isLive: boolean;
  } | null;
  routePoints: Array<{
    lat: number;
    lng: number;
    recordedAt: string | null;
  }>;
  stops: Array<{
    publicId: string;
    sequence: number;
    type: ShipmentStopType;
    name: string;
    address: string | null;
    city: string | null;
    country: string | null;
    lat: number | null;
    lng: number | null;
    status: ShipmentStopStatus;
    plannedArrivalAt: string | null;
    plannedDepartureAt: string | null;
    actualArrivalAt: string | null;
    actualDepartureAt: string | null;
    notes: string | null;
  }>;
  freightUnits: Array<{
    reference: string;
    description: string;
    weightKg: number;
    pallets: number;
    fragile: boolean;
    temperatureControlled: boolean;
    priority: 'standard' | 'express' | 'critical';
  }>;
  timeline: Array<{
    id: string | number;
    event: string;
    description: string;
    status: string | null;
    occurredAt: string | null;
  }>;
  documents: {
    allowed: boolean;
    bolPdfUrl: string | null;
    podPdfUrl: string | null;
    files: PublicTrackingDocument[];
  };
  proofOfDelivery: {
    signedBy: string;
    deliveredAt: string | null;
    notes: string | null;
    signatureUrl: string | null;
    photoUrl: string | null;
  } | null;
  trackingLink: {
    expiresAt: string | null;
    allowDocuments: boolean;
    refreshedAt: string;
  };
}
