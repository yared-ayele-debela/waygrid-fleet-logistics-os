import type {
  Depot,
  FuelEntry,
  MaintenanceOrder,
  Shipment,
  Vehicle,
  VehicleDocument,
  VehicleStatus,
  VehicleType,
} from '@/types';
import type {
  ApiDepot,
  ApiFuelLog,
  ApiGpsPosition,
  ApiShipment,
  ApiVehicle,
  ApiVehicleDocument,
  ApiWorkOrder,
} from '@/types/api';
import {
  apiClient,
  buildQueryParams,
  mockRequest,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
  type ListQueryParams,
  type PaginatedResult,
} from './client';
import { ApiError } from './errors';
import { mockDb } from './mockDb';

export interface VehicleInput {
  plate: string;
  vin: string;
  make: string;
  model: string;
  year: number;
  type: VehicleType;
  capacityKg: number;
  volumeM3: number;
  status: VehicleStatus;
  depotId: string;
  driverId: string | null;
  odometerKm: number;
  nextServiceKm: number;
  nextServiceDate: string;
  fuelType: Vehicle['fuelType'];
}

export interface VehicleDocumentUploadInput extends Omit<VehicleDocument, 'id'> {
  file?: File;
}

export interface VehicleDetailPayload {
  vehicle: Vehicle;
  trips: Shipment[];
  maintenance: MaintenanceOrder[];
  fuelLogs: FuelEntry[];
  telemetrySeries: Array<{
    time: string;
    speedKmh: number;
    engineTempC: number;
    fuelPct: number;
  }>;
}

const VALID_VEHICLE_TYPES = new Set<VehicleType>([
  'Semi-Truck',
  'Box Truck',
  'Refrigerated',
  'Flatbed',
  'Tanker',
  'Sprinter Van',
]);

function mapApiStatusToUi(status: ApiVehicle['status'] | string): VehicleStatus {
  switch (status) {
    case 'available':
      return 'active';
    case 'offline':
      return 'out_of_service';
    case 'in_transit':
    case 'loading':
    case 'maintenance':
      return status;
    default:
      return 'active';
  }
}

export function mapUiStatusToApi(status: VehicleStatus | string): string {
  switch (status) {
    case 'active':
    case 'idle':
      return 'available';
    case 'out_of_service':
      return 'offline';
    default:
      return status;
  }
}

function mapApiFuelType(fuel: string | undefined): Vehicle['fuelType'] {
  switch ((fuel ?? 'diesel').toLowerCase()) {
    case 'electric':
      return 'Electric';
    case 'lng':
      return 'LNG';
    case 'hybrid':
      return 'Hybrid';
    default:
      return 'Diesel';
  }
}

export function mapApiDepot(raw: ApiDepot): Depot {
  return {
    id: String(raw.id),
    name: raw.name,
    code: raw.code ?? `HUB-${raw.id}`,
    city: raw.city ?? raw.name,
    country: raw.country ?? (raw.region === 'EU' ? 'EU' : 'US'),
    region: raw.region === 'EU' ? 'EU' : 'US',
    lat: raw.lat,
    lng: raw.lng,
    capacityTrucks: raw.capacityTrucks ?? 20,
    activeTrucks: raw.vehiclesCount ?? 0,
    managerName: 'Hub Operations',
  };
}

function mapApiDocument(raw: ApiVehicleDocument): VehicleDocument {
  const validCategories: VehicleDocument['category'][] = [
    'Registration',
    'Insurance',
    'Inspection',
    'Hazmat Permit',
    'Emission Cert',
  ];
  const category = validCategories.includes(raw.type as VehicleDocument['category'])
    ? (raw.type as VehicleDocument['category'])
    : 'Inspection';

  return {
    id: String(raw.id),
    name: raw.name || raw.type,
    category,
    fileName: raw.filePath.split('/').pop() ?? raw.filePath,
    uploadedAt: (raw.createdAt ?? new Date().toISOString()).slice(0, 10),
    expiresAt: raw.expiresAt,
    hasFile: Boolean(raw.hasFile),
    fileUrl: raw.fileUrl ?? null,
    downloadUrl: raw.downloadUrl ?? null,
  };
}

export function mapApiVehicle(raw: ApiVehicle): Vehicle {
  const type = VALID_VEHICLE_TYPES.has(raw.type as VehicleType)
    ? (raw.type as VehicleType)
    : 'Semi-Truck';
  const depot = raw.depot;
  const pos = raw.latestPosition;

  return {
    id: String(raw.id),
    plate: raw.plate,
    vin: raw.vin,
    make: raw.make,
    model: raw.model,
    year: raw.year,
    type,
    capacityKg: raw.capacityKg,
    volumeM3: Math.round((raw.palletCapacity ?? 30) * 2.7),
    status: mapApiStatusToUi(raw.status),
    driverId: raw.currentDriverId ? String(raw.currentDriverId) : null,
    driverName: raw.currentDriver?.name ?? null,
    depotId: raw.depotId ? String(raw.depotId) : '',
    depotName: depot?.name ?? 'Unassigned Depot',
    odometerKm: raw.odometerKm,
    nextServiceKm:
      raw.nextServiceKm ?? Math.ceil((raw.odometerKm + 1) / 30000) * 30000,
    nextServiceDate:
      raw.nextServiceDate ??
      new Date(Date.now() + 28 * 86400_000).toISOString().slice(0, 10),
    fuelType: mapApiFuelType(raw.fuelType),
    region: depot?.region === 'EU' ? 'EU' : 'US',
    documents: (raw.documents ?? []).map(mapApiDocument),
    telemetry: {
      speedKmh: Math.round(pos?.speed ?? 0),
      fuelLevelPct:
        pos?.fuelLevelPct != null ? Math.round(pos.fuelLevelPct) : 74,
      engineTempC:
        pos?.engineTempC != null
          ? Math.round(pos.engineTempC)
          : (pos?.speed ?? 0) > 5
            ? 86
            : 38,
      batteryVolts:
        pos?.batteryVolts != null
          ? Number(pos.batteryVolts.toFixed(1))
          : raw.fuelType === 'electric'
            ? 398
            : 24.4,
      tirePressurePsi:
        pos?.tirePressurePsi != null ? Math.round(pos.tirePressurePsi) : 105,
      lat: pos?.lat ?? depot?.lat ?? 51.9244,
      lng: pos?.lng ?? depot?.lng ?? 4.4777,
      heading: pos?.heading ?? 0,
      updatedAt: pos?.recordedAt ?? raw.updatedAt ?? new Date().toISOString(),
    },
  };
}

function mapApiShipmentCompact(raw: ApiShipment): Shipment {
  const statusMap: Record<string, Shipment['status']> = {
    queued: 'queued',
    scheduled: 'scheduled',
    loading: 'loading',
    in_transit: 'in_transit',
    delivered: 'delivered',
    delayed: 'delayed',
    cancelled: 'delayed',
  };
  return {
    id: String(raw.id),
    reference: raw.reference,
    customer: raw.customerName ?? 'Enterprise Customer',
    status: statusMap[raw.status] ?? 'scheduled',
    origin: {
      city: raw.origin?.city ?? 'Origin',
      country: raw.origin?.country ?? 'US',
      address: raw.origin?.address ?? '',
      lat: raw.origin?.lat ?? 0,
      lng: raw.origin?.lng ?? 0,
    },
    destination: {
      city: raw.destination?.city ?? 'Destination',
      country: raw.destination?.country ?? 'US',
      address: raw.destination?.address ?? '',
      lat: raw.destination?.lat ?? 0,
      lng: raw.destination?.lng ?? 0,
    },
    region: raw.origin?.region === 'EU' ? 'EU' : 'US',
    vehicleId: raw.vehicle ? String(raw.vehicle.id) : null,
    vehiclePlate: raw.vehicle?.plate ?? null,
    driverId: raw.driver ? String(raw.driver.id) : null,
    driverName: raw.driver?.name ?? null,
    weightKg: raw.totalWeightKg ?? 0,
    distanceKm: raw.distanceKm,
    revenueUsd: raw.revenue,
    scheduledDeparture: raw.scheduledStart ?? new Date().toISOString(),
    estimatedArrival: raw.scheduledEnd ?? new Date().toISOString(),
    actualArrival: raw.actualEnd,
    progressPct: raw.progressPercent,
    freightUnits: [],
    timeline: [],
    documents: [],
    podSignedBy: raw.proofOfDelivery?.signedBy ?? null,
    podSignedAt: raw.proofOfDelivery?.deliveredAt ?? null,
    notes: raw.notes ?? '',
  };
}

function mapApiWorkOrder(raw: ApiWorkOrder, fallbackPlate: string): MaintenanceOrder {
  const categories: MaintenanceOrder['category'][] = [
    'Engine',
    'Brakes',
    'Tires',
    'Electrical',
    'Preventive',
    'Refrigeration',
  ];
  const category = categories.includes(raw.category as MaintenanceOrder['category'])
    ? (raw.category as MaintenanceOrder['category'])
    : 'Preventive';

  return {
    id: String(raw.id),
    code: raw.code,
    vehicleId: String(raw.vehicleId),
    vehiclePlate: raw.vehicle?.plate ?? fallbackPlate,
    title: raw.title,
    category,
    status: raw.status,
    priority: raw.priority,
    scheduledDate: (raw.scheduledAt ?? raw.openedAt).slice(0, 10),
    completedDate: raw.closedAt ? raw.closedAt.slice(0, 10) : null,
    costUsd: raw.cost,
    vendor: raw.vendor ?? 'Waygrid Workshop',
    mechanic: raw.mechanic ?? 'Assigned Tech',
    odometerKm: 0,
    notes: raw.notes ?? '',
  };
}

function mapApiFuelLog(raw: ApiFuelLog, fallbackPlate: string): FuelEntry {
  return {
    id: String(raw.id),
    vehicleId: String(raw.vehicleId),
    vehiclePlate: raw.vehiclePlate ?? fallbackPlate,
    driverId: raw.driverId ? String(raw.driverId) : '',
    driverName: raw.driverName ?? 'Driver',
    date: raw.filledAt.slice(0, 10),
    station: raw.station,
    city: raw.station,
    liters: raw.liters,
    pricePerLiterUsd: raw.liters > 0 ? Number((raw.cost / raw.liters).toFixed(2)) : 0,
    totalCostUsd: raw.cost,
    odometerKm: raw.odometerKm,
    kmSinceLastFill: raw.distanceKm,
    litersPer100Km: raw.litersPer100km ?? 0,
    costPerKmUsd: raw.costPerKm ?? 0,
    anomaly: raw.isAnomaly,
    anomalyReason: raw.anomalyReason,
  };
}

function toLaravelVehiclePayload(input: Partial<VehicleInput>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (input.plate !== undefined) payload.plate = input.plate.toUpperCase();
  if (input.vin !== undefined) payload.vin = input.vin.toUpperCase();
  if (input.make !== undefined) payload.make = input.make;
  if (input.model !== undefined) payload.model = input.model;
  if (input.year !== undefined) payload.year = Number(input.year);
  if (input.type !== undefined) payload.type = input.type;
  if (input.capacityKg !== undefined) payload.capacity_kg = Number(input.capacityKg);
  if (input.volumeM3 !== undefined) {
    payload.pallet_capacity = Math.max(1, Math.min(66, Math.round(Number(input.volumeM3) / 2.7)));
  }
  if (input.status !== undefined) payload.status = mapUiStatusToApi(input.status);
  if (input.depotId !== undefined) {
    payload.depot_id = input.depotId ? Number(input.depotId) : null;
  }
  if (input.driverId !== undefined) {
    payload.current_driver_id = input.driverId ? Number(input.driverId) : null;
  }
  if (input.odometerKm !== undefined) payload.odometer_km = Number(input.odometerKm);
  if (input.fuelType !== undefined) payload.fuel_type = input.fuelType.toLowerCase();

  return payload;
}

function mapSortKeyToLaravel(sort?: string): string | undefined {
  if (!sort) return undefined;
  const desc = sort.startsWith('-');
  const raw = sort.replace(/^[-+]/, '');
  const map: Record<string, string> = {
    plate: 'plate',
    model: 'model',
    type: 'type',
    capacityKg: 'capacity_kg',
    status: 'status',
    odometerKm: 'odometer_km',
    nextServiceDate: 'created_at',
  };
  const col = map[raw] ?? raw;
  return desc ? `-${col}` : col;
}

export const vehiclesApi = {
  /** GET /api/v1/vehicles?filter[status]=&filter[type]=&filter[depot_id]=&sort=&page=&per_page=&q= */
  list: async (params: ListQueryParams = {}): Promise<PaginatedResult<Vehicle>> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const q = (params.q ?? '').trim().toLowerCase();
        const statusFilter = params.filter?.status;
        const typeFilter = params.filter?.type;
        const depotFilter = params.filter?.depotId ?? params.filter?.depot_id;

        let items = mockDb.vehicles.filter((v) => {
          if (statusFilter && statusFilter !== 'all' && v.status !== statusFilter) return false;
          if (typeFilter && typeFilter !== 'all' && v.type !== typeFilter) return false;
          if (depotFilter && depotFilter !== 'all' && v.depotId !== String(depotFilter)) return false;
          if (q) {
            const hay = `${v.plate} ${v.make} ${v.model} ${v.vin} ${v.driverName ?? ''} ${v.depotName}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        if (params.sort) {
          const desc = params.sort.startsWith('-');
          const key = params.sort.replace(/^[-+]/, '') as keyof Vehicle;
          items = [...items].sort((a, b) => {
            const av = a[key] ?? '';
            const bv = b[key] ?? '';
            const cmp =
              typeof av === 'number' && typeof bv === 'number'
                ? av - bv
                : String(av).localeCompare(String(bv), undefined, { numeric: true });
            return desc ? -cmp : cmp;
          });
        }

        const page = params.page ?? 1;
        const perPage = params.perPage ?? 10;
        const total = items.length;
        const lastPage = Math.max(1, Math.ceil(total / perPage));
        const start = (page - 1) * perPage;
        const pageItems = items.slice(start, start + perPage);

        return {
          data: pageItems,
          meta: {
            currentPage: page,
            lastPage,
            perPage,
            total,
            from: total === 0 ? null : start + 1,
            to: total === 0 ? null : Math.min(start + perPage, total),
          },
          links: { first: null, last: null, prev: null, next: null },
        };
      });
    }

    const mappedFilter: Record<string, string | number | boolean | null | undefined> = {
      ...(params.filter ?? {}),
    };
    if (mappedFilter.status && typeof mappedFilter.status === 'string') {
      mappedFilter.status = mapUiStatusToApi(mappedFilter.status);
    }

    const query = buildQueryParams({
      ...params,
      sort: mapSortKeyToLaravel(params.sort),
      filter: mappedFilter,
    });

    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/vehicles', { params: query });
    const rawItems = toCamelCaseDeep<ApiVehicle[]>(res.data.data ?? []);
    const meta = toCamelCaseDeep<{
      currentPage?: number;
      lastPage?: number;
      perPage?: number;
      total?: number;
      from?: number | null;
      to?: number | null;
    }>(res.data.meta ?? {});

    return {
      data: rawItems.map(mapApiVehicle),
      meta: {
        currentPage: meta.currentPage ?? params.page ?? 1,
        lastPage: meta.lastPage ?? 1,
        perPage: meta.perPage ?? params.perPage ?? 10,
        total: meta.total ?? rawItems.length,
        from: meta.from ?? null,
        to: meta.to ?? null,
      },
      links: {
        first: res.data.links?.first ?? null,
        last: res.data.links?.last ?? null,
        prev: res.data.links?.prev ?? null,
        next: res.data.links?.next ?? null,
      },
    };
  },

  /** Convenience unpaginated list (used by dropdown selectors) */
  listAll: async (): Promise<Vehicle[]> => {
    const result = await vehiclesApi.list({ page: 1, perPage: 100 });
    return result.data;
  },

  /** GET /api/v1/depots */
  listDepots: async (): Promise<Depot[]> => {
    if (USE_MOCKS) {
      return mockRequest(() => mockDb.depots);
    }
    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/depots', {
      params: { per_page: 100 },
    });
    return toCamelCaseDeep<ApiDepot[]>(res.data.data ?? []).map(mapApiDepot);
  },

  /** GET /api/v1/vehicles/:id + related sub-resources */
  getDetail: async (id: string): Promise<VehicleDetailPayload> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const vehicle = mockDb.vehicles.find((v) => v.id === id);
        if (!vehicle) throw new ApiError(`Vehicle "${id}" not found.`, 404, 'NOT_FOUND');

        const trips = mockDb.shipments.filter((s) => s.vehicleId === id);
        const maintenance = mockDb.maintenanceOrders.filter((m) => m.vehicleId === id);
        const fuelLogs = mockDb.fuelEntries.filter((f) => f.vehicleId === id);
        const baseSpeed = vehicle.telemetry.speedKmh || 72;
        const baseFuel = vehicle.telemetry.fuelLevelPct;

        return {
          vehicle,
          trips,
          maintenance,
          fuelLogs,
          telemetrySeries: [
            { time: '06:00', speedKmh: Math.max(0, baseSpeed - 18), engineTempC: 76, fuelPct: Math.min(100, baseFuel + 14) },
            { time: '08:00', speedKmh: baseSpeed + 4, engineTempC: 84, fuelPct: Math.min(100, baseFuel + 11) },
            { time: '10:00', speedKmh: baseSpeed + 8, engineTempC: 88, fuelPct: Math.min(100, baseFuel + 7) },
            { time: '12:00', speedKmh: Math.max(0, baseSpeed - 26), engineTempC: 81, fuelPct: Math.min(100, baseFuel + 5) },
            { time: '14:00', speedKmh: baseSpeed + 6, engineTempC: 89, fuelPct: Math.min(100, baseFuel + 3) },
            { time: '16:00', speedKmh: baseSpeed, engineTempC: vehicle.telemetry.engineTempC, fuelPct: baseFuel },
          ],
        };
      });
    }

    const [vehRes, tripsRes, maintRes, fuelRes, telRes] = await Promise.all([
      apiClient.get<LaravelEnvelope<unknown>>(`/vehicles/${id}`),
      apiClient.get<LaravelEnvelope<unknown[]>>(`/vehicles/${id}/trips`, { params: { per_page: 25 } }),
      apiClient.get<LaravelEnvelope<unknown[]>>(`/vehicles/${id}/maintenance`, { params: { per_page: 25 } }),
      apiClient.get<LaravelEnvelope<unknown[]>>(`/vehicles/${id}/fuel`, { params: { per_page: 25 } }),
      apiClient.get<LaravelEnvelope<{ history?: ApiGpsPosition[] }>>(`/vehicles/${id}/telemetry`),
    ]);

    const vehicle = mapApiVehicle(toCamelCaseDeep<ApiVehicle>(vehRes.data.data));
    const trips = toCamelCaseDeep<ApiShipment[]>(tripsRes.data.data ?? []).map(mapApiShipmentCompact);
    const maintenance = toCamelCaseDeep<ApiWorkOrder[]>(maintRes.data.data ?? []).map((wo) =>
      mapApiWorkOrder(wo, vehicle.plate),
    );
    const fuelLogs = toCamelCaseDeep<ApiFuelLog[]>(fuelRes.data.data ?? []).map((f) =>
      mapApiFuelLog(f, vehicle.plate),
    );

    const tel = toCamelCaseDeep<{
      latestPosition?: ApiGpsPosition | null;
      history?: ApiGpsPosition[];
    }>(telRes.data.data ?? {});

    if (tel.latestPosition) {
      const lp = tel.latestPosition;
      vehicle.telemetry = {
        ...vehicle.telemetry,
        speedKmh: Math.round(lp.speed ?? vehicle.telemetry.speedKmh),
        fuelLevelPct:
          lp.fuelLevelPct != null ? Math.round(lp.fuelLevelPct) : vehicle.telemetry.fuelLevelPct,
        engineTempC:
          lp.engineTempC != null ? Math.round(lp.engineTempC) : vehicle.telemetry.engineTempC,
        batteryVolts:
          lp.batteryVolts != null
            ? Number(lp.batteryVolts.toFixed(1))
            : vehicle.telemetry.batteryVolts,
        tirePressurePsi:
          lp.tirePressurePsi != null
            ? Math.round(lp.tirePressurePsi)
            : vehicle.telemetry.tirePressurePsi,
        lat: lp.lat ?? vehicle.telemetry.lat,
        lng: lp.lng ?? vehicle.telemetry.lng,
        heading: lp.heading ?? vehicle.telemetry.heading,
        updatedAt: lp.recordedAt ?? vehicle.telemetry.updatedAt,
      };
    }

    const telemetrySeries = (tel.history ?? []).map((pt, idx) => ({
      time: new Date(pt.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      speedKmh: Math.round(pt.speed),
      engineTempC:
        pt.engineTempC != null
          ? Math.round(pt.engineTempC)
          : pt.speed > 5
            ? 82 + (idx % 9)
            : 38,
      fuelPct:
        pt.fuelLevelPct != null
          ? Math.round(pt.fuelLevelPct)
          : Math.max(15, 88 - idx * 2),
    }));

    return { vehicle, trips, maintenance, fuelLogs, telemetrySeries };
  },

  /** POST /api/v1/vehicles */
  create: async (input: VehicleInput): Promise<Vehicle> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const depot = mockDb.depots.find((d) => d.id === input.depotId) ?? mockDb.depots[0];
        const driver = input.driverId
          ? mockDb.drivers.find((d) => d.id === input.driverId) ?? null
          : null;
        const created: Vehicle = {
          id: `veh-${Date.now().toString(36)}`,
          plate: input.plate.toUpperCase(),
          vin: input.vin.toUpperCase(),
          make: input.make,
          model: input.model,
          year: input.year,
          type: input.type,
          capacityKg: input.capacityKg,
          volumeM3: input.volumeM3,
          status: input.status,
          driverId: driver?.id ?? null,
          driverName: driver?.name ?? null,
          depotId: depot.id,
          depotName: depot.name,
          odometerKm: input.odometerKm,
          nextServiceKm: input.nextServiceKm,
          nextServiceDate: input.nextServiceDate,
          fuelType: input.fuelType,
          region: depot.region,
          documents: [],
          telemetry: {
            speedKmh: input.status === 'in_transit' ? 82 : 0,
            fuelLevelPct: 88,
            engineTempC: 72,
            batteryVolts: input.fuelType === 'Electric' ? 400 : 24.4,
            tirePressurePsi: 106,
            lat: depot.lat,
            lng: depot.lng,
            heading: 90,
            updatedAt: new Date().toISOString(),
          },
        };
        mockDb.vehicles.unshift(created);
        return created;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>(
      '/vehicles',
      toLaravelVehiclePayload(input),
    );
    return mapApiVehicle(toCamelCaseDeep<ApiVehicle>(res.data.data));
  },

  /** PUT /api/v1/vehicles/:id */
  update: async (id: string, input: Partial<VehicleInput>): Promise<Vehicle> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const index = mockDb.vehicles.findIndex((v) => v.id === id);
        if (index === -1) throw new ApiError(`Vehicle "${id}" not found.`, 404, 'NOT_FOUND');
        const current = mockDb.vehicles[index];
        const depot = input.depotId
          ? mockDb.depots.find((d) => d.id === input.depotId) ?? mockDb.depots[0]
          : null;
        const updated: Vehicle = {
          ...current,
          ...input,
          depotId: depot ? depot.id : current.depotId,
          depotName: depot ? depot.name : current.depotName,
        };
        mockDb.vehicles[index] = updated;
        return updated;
      });
    }

    const res = await apiClient.put<LaravelEnvelope<unknown>>(
      `/vehicles/${id}`,
      toLaravelVehiclePayload(input),
    );
    return mapApiVehicle(toCamelCaseDeep<ApiVehicle>(res.data.data));
  },

  /** DELETE /api/v1/vehicles/:id */
  remove: async (id: string): Promise<{ deletedId: string }> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        mockDb.vehicles = mockDb.vehicles.filter((v) => v.id !== id);
        return { deletedId: id };
      });
    }

    await apiClient.delete(`/vehicles/${id}`);
    return { deletedId: id };
  },

  /** POST /api/v1/vehicles/:id/documents (multipart/form-data when File provided) */
  addDocument: async (
    vehicleId: string,
    doc: VehicleDocumentUploadInput,
  ): Promise<VehicleDocument> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const vehicle = mockDb.vehicles.find((v) => v.id === vehicleId);
        if (!vehicle) throw new ApiError(`Vehicle "${vehicleId}" not found.`, 404, 'NOT_FOUND');
        const objectUrl = doc.file ? URL.createObjectURL(doc.file) : null;
        const created: VehicleDocument = {
          id: `doc-${Date.now().toString(36)}`,
          name: doc.name,
          category: doc.category,
          fileName: doc.file?.name ?? doc.fileName,
          uploadedAt: doc.uploadedAt,
          expiresAt: doc.expiresAt,
          hasFile: Boolean(doc.file),
          fileUrl: objectUrl,
          downloadUrl: objectUrl,
        };
        vehicle.documents.unshift(created);
        return created;
      });
    }

    const formData = new FormData();
    formData.append('type', doc.category);
    formData.append('name', doc.name);
    formData.append('expires_at', doc.expiresAt);
    if (doc.file) {
      formData.append('file', doc.file, doc.file.name);
    } else {
      formData.append('file_path', `documents/vehicles/${doc.fileName}`);
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>(
      `/vehicles/${vehicleId}/documents`,
      formData,
    );
    return mapApiDocument(toCamelCaseDeep<ApiVehicleDocument>(res.data.data));
  },

  /** GET /api/v1/vehicles/:id/documents/:documentId/download */
  downloadDocument: async (
    vehicleId: string,
    documentId: string,
    fileName: string,
    options: { inline?: boolean; fallbackUrl?: string | null } = {},
  ): Promise<void> => {
    if (USE_MOCKS) {
      if (!options.fallbackUrl) {
        throw new ApiError('No stored file is attached to this document.', 404, 'FILE_NOT_FOUND');
      }
      if (options.inline) {
        window.open(options.fallbackUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      const link = document.createElement('a');
      link.href = options.fallbackUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      return;
    }

    const res = await apiClient.get<Blob>(
      `/vehicles/${vehicleId}/documents/${documentId}/download`,
      {
        params: options.inline ? { inline: 1 } : undefined,
        responseType: 'blob',
      },
    );

    const blobUrl = URL.createObjectURL(res.data);
    if (options.inline) {
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      return;
    }

    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
  },
};
