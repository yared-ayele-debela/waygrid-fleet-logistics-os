import type { UserRole } from './index';

export interface ApiDepot {
  id: number;
  publicId: string;
  name: string;
  code: string | null;
  address: string;
  city: string | null;
  country: string | null;
  region: 'EU' | 'US';
  lat: number;
  lng: number;
  capacityTrucks: number;
  vehiclesCount?: number;
}

export interface ApiLocation {
  id: number;
  publicId: string;
  name: string;
  address: string;
  city: string | null;
  country: string | null;
  region: 'EU' | 'US';
  lat: number;
  lng: number;
  type: string;
}

export interface ApiGpsPosition {
  id?: number;
  vehicleId?: number;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  fuelLevelPct?: number | null;
  engineTempC?: number | null;
  batteryVolts?: number | null;
  tirePressurePsi?: number | null;
  recordedAt: string;
}

export interface ApiVehicleDocument {
  id: number;
  publicId: string;
  vehicleId: number;
  type: string;
  name: string;
  filePath: string;
  hasFile?: boolean;
  fileUrl?: string | null;
  downloadUrl?: string | null;
  expiresAt: string;
  daysUntilExpiry: number | null;
  expiryState: 'expired' | 'expiring_soon' | 'valid' | 'unknown';
  createdAt?: string;
}

export interface ApiDriverSummary {
  id: number;
  publicId: string;
  userId: number;
  name: string | null;
  email: string | null;
  avatar?: string | null;
  depotId: number | null;
  depot?: ApiDepot | null;
  licenseNumber: string;
  licenseClass: string;
  licenseExpiresAt: string;
  licenseDaysRemaining: number | null;
  licenseStatus: 'expired' | 'expiring_soon' | 'valid' | 'unknown';
  phone: string;
  status: string;
  performanceScore: number;
  onTimeRate?: number | null;
  totalKm?: number | null;
  hoursThisWeek: number;
  currentVehicle?: {
    id: number;
    publicId: string;
    plate: string;
    model: string;
  } | null;
  shipmentsCount?: number;
  violationsCount?: number;
  createdAt?: string;
}

export interface ApiDriverViolation {
  id: number;
  publicId: string;
  driverId: number;
  type: string;
  severity: 'low' | 'medium' | 'high';
  description: string;
  occurredAt: string;
  resolvedAt: string | null;
  isResolved: boolean;
}

export interface ApiDriverHos {
  driverId: number;
  publicId: string;
  hoursThisWeek: number;
  weeklyLimitHours: number;
  remainingHours: number;
  isCompliant: boolean;
  dailyBreakdown: Array<{
    day: string;
    drivingHours: number;
    onDutyHours: number;
    restHours: number;
    dailyLimitHours: number;
  }>;
}

export interface ApiVehicle {
  id: number;
  publicId: string;
  plate: string;
  make: string;
  model: string;
  type: string;
  capacityKg: number;
  palletCapacity: number;
  bayLayoutId: number | null;
  status: 'available' | 'in_transit' | 'loading' | 'maintenance' | 'offline';
  odometerKm: number;
  vin: string;
  year: number;
  fuelType: 'diesel' | 'electric' | 'lng' | 'hybrid';
  depotId: number | null;
  depot?: ApiDepot | null;
  currentDriverId: number | null;
  currentDriver?: ApiDriverSummary | null;
  latestPosition?: ApiGpsPosition | null;
  nextServiceKm?: number | null;
  nextServiceDate?: string | null;
  documents?: ApiVehicleDocument[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiFreightUnit {
  id: number;
  publicId: string;
  reference: string;
  shipmentId: number | null;
  description: string;
  weightKg: number;
  pallets: number;
  routeCode: string;
  status: string;
  fragile: boolean;
  temperatureControlled: boolean;
  priority: 'standard' | 'express' | 'critical';
  shipment?: {
    id: number;
    publicId: string;
    reference: string;
    status: string;
  } | null;
  createdAt?: string;
}

export interface ApiProofOfDelivery {
  id: number;
  publicId: string;
  shipmentId: number;
  signedBy: string;
  signaturePath: string | null;
  signatureUrl?: string | null;
  photoPath: string | null;
  photoUrl?: string | null;
  notes: string | null;
  deliveredAt: string;
}

export interface ApiShipment {
  id: number;
  publicId: string;
  reference: string;
  customerName: string | null;
  status: 'queued' | 'scheduled' | 'loading' | 'in_transit' | 'delivered' | 'delayed' | 'cancelled';
  progressPercent: number;
  distanceKm: number;
  revenue: number;
  notes: string | null;
  origin?: ApiLocation | null;
  destination?: ApiLocation | null;
  vehicle?: ApiVehicle | null;
  driver?: ApiDriverSummary | null;
  dispatcher?: { id: number; publicId: string; name: string } | null;
  freightUnits?: ApiFreightUnit[];
  freightUnitsCount?: number;
  totalWeightKg?: number;
  documents?: Array<{
    id: number;
    publicId?: string;
    name: string;
    type: string;
    filePath?: string | null;
    hasFile?: boolean;
    fileUrl?: string | null;
    downloadUrl?: string | null;
    sizeKb: number;
    uploadedAt: string;
  }>;
  proofOfDelivery?: ApiProofOfDelivery | null;
  trackingLink?: {
    id: number;
    publicId: string;
    token: string;
    shareUrl: string;
    isActive: boolean;
    isAccessible: boolean;
    allowDocuments: boolean;
    viewCount: number;
    lastViewedAt: string | null;
    expiresAt: string | null;
  } | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  createdAt?: string;
}

export interface ApiLoadPlanAssignment {
  id: number;
  loadPlanId: number;
  bayId: number;
  bayCode?: string;
  bayRow?: number;
  bayCol?: number;
  bayMaxWeightKg?: number;
  freightUnitId: number;
  freightUnit?: ApiFreightUnit;
  sequence: number;
}

export interface ApiLoadPlan {
  id: number;
  publicId: string;
  code: string;
  vehicleId: number;
  vehicle?: ApiVehicle;
  shipmentId: number | null;
  shipment?: ApiShipment | null;
  status: 'planning' | 'loaded';
  createdBy: number | null;
  creator?: { id: number; name: string } | null;
  assignments?: ApiLoadPlanAssignment[];
  assignmentsCount?: number;
  totalWeightKg?: number;
  loadedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiVehicleBaysResponse {
  vehicle: {
    id: number;
    publicId: string;
    plate: string;
    make: string;
    model: string;
    capacityKg: number;
    palletCapacity: number;
  };
  layout: {
    id: number;
    name: string;
    rows: number;
    cols: number;
  } | null;
  activeLoadPlanId: number | null;
  activeLoadPlanPublicId: string | null;
  activeLoadPlanCode: string | null;
  activeLoadPlanStatus?: 'planning' | 'loaded' | null;
  activeLoadPlanLoadedAt?: string | null;
  bays: Array<{
    id: number;
    code: string;
    row: number;
    col: number;
    maxWeightKg: number;
    state: 'occupied' | 'available';
    weightKg: number;
    utilizationPercent: number;
    routeCode: string | null;
    assignment: {
      id: number;
      sequence: number;
      freightUnitId: number;
      reference: string | null;
      description: string | null;
      weightKg: number | null;
      pallets: number | null;
      routeCode: string | null;
      priority: string | null;
    } | null;
  }>;
}

export interface ApiLoadPlanBalance {
  loadPlanId: number;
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

export interface ApiGanttBar {
  id: number;
  publicId: string;
  reference: string;
  label: string;
  customer: string | null;
  start: string | null;
  end: string | null;
  status: 'active' | 'scheduled' | 'completed';
  shipmentStatus: string;
  progressPercent: number;
}

export interface ApiDispatchAssignment {
  id: number;
  publicId: string;
  status: 'unassigned' | 'assigned' | 'en_route' | 'completed';
  shipmentId: number;
  shipment?: ApiShipment;
  driverId: number | null;
  driver?: ApiDriverSummary | null;
  vehicleId: number | null;
  vehicle?: ApiVehicle | null;
  sentToDriverAt: string | null;
  conflictReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiDispatchBoard {
  columns: {
    unassigned: ApiDispatchAssignment[];
    assigned: ApiDispatchAssignment[];
    enRoute: ApiDispatchAssignment[];
    completed: ApiDispatchAssignment[];
  };
  counts: Record<string, number>;
}

export interface ApiWorkOrder {
  id: number;
  publicId: string;
  code: string;
  vehicleId: number;
  vehicle?: { id: number; publicId: string; plate: string; model: string };
  title: string;
  category: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'in_progress' | 'done';
  cost: number;
  vendor: string | null;
  mechanic: string | null;
  notes: string | null;
  openedAt: string;
  scheduledAt: string | null;
  closedAt: string | null;
}

export interface ApiMaintenanceSchedule {
  id: number;
  publicId: string;
  vehicleId: number;
  vehiclePlate?: string;
  vehicleOdometerKm?: number;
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

export interface ApiFuelLog {
  id: number;
  publicId: string;
  vehicleId: number;
  vehiclePlate?: string;
  driverId: number | null;
  driverName?: string | null;
  liters: number;
  cost: number;
  odometerKm: number;
  distanceKm: number;
  litersPer100km: number | null;
  costPerKm: number | null;
  station: string;
  filledAt: string;
  isAnomaly: boolean;
  anomalyReason: string | null;
}

export interface ApiGeofence {
  id: number;
  publicId: string;
  name: string;
  type: string;
  centerLat: number;
  centerLng: number;
  radiusM: number;
  color: string;
}

export interface ApiAlert {
  id: number;
  publicId: string;
  type: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  vehicleId: number | null;
  vehiclePlate?: string | null;
  shipmentId: number | null;
  shipmentReference?: string | null;
  driverId: number | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface ApiActivity {
  id: number;
  logName: string;
  description: string;
  event: string | null;
  subjectType: string | null;
  subjectId: number | null;
  causer: { id: number; name: string } | null;
  properties: Record<string, unknown>;
  createdAt: string;
}

export interface ApiDashboardKpis {
  periodDays: number;
  activeTrucks: { value: number; total: number; trendPercent: number };
  onTimeRate: { value: number; trendPercent: number };
  totalWeightKg: { value: number; trendPercent: number };
  openAlerts: { value: number; trendPercent: number };
  fuelCost: { value: number; trendPercent: number };
  revenue: { value: number; trendPercent: number };
}

export interface ApiCompanySetting {
  id: number;
  companyName: string;
  legalEntity: string;
  taxId: string;
  hqAddress: string;
  timezone: string;
  currency: 'USD' | 'EUR' | 'GBP';
  distanceUnit: 'km' | 'mi';
  weightUnit: 'kg' | 'lb';
  integrations: Record<string, boolean>;
  updatedAt?: string;
}

export interface ApiNotificationRule {
  id: number;
  publicId: string;
  userId: number;
  event: string;
  channel: 'email' | 'sms' | 'in_app' | 'webhook';
  enabled: boolean;
}

export interface ApiAdminUser {
  id: number;
  publicId: string;
  name: string;
  email: string;
  role: UserRole;
  roles: UserRole[];
  permissions: string[];
  avatar: string | null;
  locale: string;
}

export interface ApiIntegration {
  id: number;
  publicId: string;
  provider: string;
  name: string;
  category: string;
  description: string;
  enabled: boolean;
  endpointUrl: string | null;
  hasApiKey: boolean;
  apiKeyHint: string | null;
  hasWebhookSecret: boolean;
  webhookSecretHint: string | null;
  settings: {
    channel?: string;
    organizationId?: string;
    syncIntervalMinutes?: number;
    [key: string]: unknown;
  };
  lastSyncedAt: string | null;
  lastSyncStatus: 'queued' | 'syncing' | 'success' | 'failed' | null;
  lastSyncMessage: string | null;
  lastSyncRecords: number;
  updatedAt?: string;
}
