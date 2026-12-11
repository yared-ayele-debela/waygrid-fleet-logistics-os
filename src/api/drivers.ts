import type { Driver, DriverAvailability, DriverViolation, HosDayEntry, Shipment } from '@/types';
import type {
  ApiDriverHos,
  ApiDriverSummary,
  ApiDriverViolation,
  ApiShipment,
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
import { daysUntil } from '@/lib/format';

export interface DriverInput {
  name: string;
  email: string;
  phone: string;
  licenseNumber: string;
  licenseClass: Driver['licenseClass'];
  licenseExpiry: string;
  availability: Driver['availability'];
  depotId: string;
  assignedVehicleId: string | null;
}

export interface DriverDetailPayload {
  driver: Driver;
  trips: Shipment[];
}

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : name.slice(0, 2).toUpperCase() || 'DR';
}

function mapApiDriver(
  raw: ApiDriverSummary,
  violations: DriverViolation[] = [],
  hosWeekly: HosDayEntry[] = [],
): Driver {
  const name = raw.name ?? `Driver #${raw.id}`;
  const validClasses: Driver['licenseClass'][] = ['CDL-A', 'CDL-B', 'CE', 'C1E'];
  const licenseClass = validClasses.includes(raw.licenseClass as Driver['licenseClass'])
    ? (raw.licenseClass as Driver['licenseClass'])
    : 'CDL-A';
  const validAvail: DriverAvailability[] = ['available', 'on_duty', 'driving', 'off_duty', 'on_leave'];
  const availability = validAvail.includes(raw.status as DriverAvailability)
    ? (raw.status as DriverAvailability)
    : 'available';

  return {
    id: String(raw.id),
    name,
    email: raw.email ?? '',
    phone: raw.phone,
    avatarInitials: initialsFrom(name),
    licenseNumber: raw.licenseNumber,
    licenseClass,
    licenseExpiry: raw.licenseExpiresAt,
    availability,
    performanceScore: raw.performanceScore,
    onTimeRate: Math.min(99.5, Number((88 + (raw.performanceScore - 80) * 0.55).toFixed(1))),
    totalTrips: raw.shipmentsCount ?? 0,
    totalKm: (raw.shipmentsCount ?? 12) * 850,
    assignedVehicleId: raw.currentVehicle ? String(raw.currentVehicle.id) : null,
    assignedVehiclePlate: raw.currentVehicle?.plate ?? null,
    depotId: raw.depotId ? String(raw.depotId) : '',
    depotName: raw.depot?.name ?? 'Regional Hub',
    region: raw.depot?.region === 'EU' ? 'EU' : 'US',
    violations,
    hosWeekly:
      hosWeekly.length > 0
        ? hosWeekly
        : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => ({
            day,
            drivingHours: idx < 5 ? Number((raw.hoursThisWeek / 5).toFixed(1)) : 0,
            onDutyHours: idx < 5 ? Number((raw.hoursThisWeek / 5 + 1.8).toFixed(1)) : 0,
            restHours: idx < 5 ? 14 : 24,
            limitHours: 11,
          })),
  };
}

function mapApiTrip(raw: ApiShipment): Shipment {
  return {
    id: String(raw.id),
    reference: raw.reference,
    customer: raw.customerName ?? 'Customer',
    status: raw.status === 'cancelled' ? 'delayed' : raw.status,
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

function mapDriverSortKeyToLaravel(sort?: string): string | undefined {
  if (!sort) return undefined;
  const desc = sort.startsWith('-');
  const raw = sort.replace(/^[-+]/, '');
  const map: Record<string, string> = {
    name: 'name',
    licenseExpiry: 'license_expires_at',
    availability: 'status',
    performanceScore: 'performance_score',
  };
  const col = map[raw] ?? raw;
  return desc ? `-${col}` : col;
}

export const driversApi = {
  /** GET /api/v1/drivers?filter[status]=&filter[license_status]=&sort=&page=&per_page=&q= */
  listPaginated: async (params: ListQueryParams = {}): Promise<PaginatedResult<Driver>> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const q = (params.q ?? '').trim().toLowerCase();
        const statusFilter = params.filter?.status;
        const licenseFilter = params.filter?.licenseStatus ?? params.filter?.license_status;

        let items = mockDb.drivers.filter((d) => {
          if (statusFilter && statusFilter !== 'all' && d.availability !== statusFilter) {
            return false;
          }
          if (licenseFilter && licenseFilter !== 'all') {
            const days = daysUntil(d.licenseExpiry);
            if (licenseFilter === 'expired' && !(days < 0)) return false;
            if (licenseFilter === 'expiring' && !(days >= 0 && days <= 30)) return false;
            if (licenseFilter === 'valid' && !(days > 30)) return false;
          }
          if (q) {
            const hay = `${d.name} ${d.email} ${d.licenseNumber} ${d.depotName} ${d.assignedVehiclePlate ?? ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        if (params.sort) {
          const desc = params.sort.startsWith('-');
          const key = params.sort.replace(/^[-+]/, '') as keyof Driver;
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

    const query = buildQueryParams({
      ...params,
      sort: mapDriverSortKeyToLaravel(params.sort),
    });

    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/drivers', { params: query });
    const rawItems = toCamelCaseDeep<ApiDriverSummary[]>(res.data.data ?? []);
    const meta = toCamelCaseDeep<{
      currentPage?: number;
      lastPage?: number;
      perPage?: number;
      total?: number;
      from?: number | null;
      to?: number | null;
    }>(res.data.meta ?? {});

    return {
      data: rawItems.map((d) => mapApiDriver(d)),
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

  /** GET /api/v1/drivers?filter[status]=&sort=&q=&per_page=100 */
  listDrivers: async (params: ListQueryParams = {}): Promise<Driver[]> => {
    const result = await driversApi.listPaginated({ page: 1, perPage: 100, ...params });
    return result.data;
  },

  /** GET /api/v1/drivers/:id + /trips + /hours-of-service + /violations */
  getDriverDetail: async (id: string): Promise<DriverDetailPayload> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const driver = mockDb.drivers.find((d) => d.id === id);
        if (!driver) throw new ApiError(`Driver "${id}" not found.`, 404, 'NOT_FOUND');
        const trips = mockDb.shipments.filter((s) => s.driverId === id);
        return { driver, trips };
      });
    }

    const [drvRes, tripsRes, hosRes, vioRes] = await Promise.all([
      apiClient.get<LaravelEnvelope<unknown>>(`/drivers/${id}`),
      apiClient.get<LaravelEnvelope<unknown[]>>(`/drivers/${id}/trips`, { params: { per_page: 25 } }),
      apiClient.get<LaravelEnvelope<unknown>>(`/drivers/${id}/hours-of-service`),
      apiClient.get<LaravelEnvelope<unknown[]>>(`/drivers/${id}/violations`),
    ]);

    const drvRaw = toCamelCaseDeep<ApiDriverSummary>(drvRes.data.data);
    const hosRaw = toCamelCaseDeep<ApiDriverHos>(hosRes.data.data);
    const vioRaw = toCamelCaseDeep<ApiDriverViolation[]>(vioRes.data.data ?? []);

    const violations: DriverViolation[] = vioRaw.map((v) => ({
      id: String(v.id),
      date: v.occurredAt.slice(0, 10),
      type: (['Speeding', 'HOS Exceeded', 'Harsh Braking', 'Idling', 'Inspection Defect'].includes(v.type)
        ? v.type
        : 'Speeding') as DriverViolation['type'],
      severity: v.severity,
      description: v.description,
      resolved: v.isResolved,
    }));

    const hosWeekly: HosDayEntry[] = (hosRaw.dailyBreakdown ?? []).map((d) => ({
      day: d.day,
      drivingHours: d.drivingHours,
      onDutyHours: d.onDutyHours,
      restHours: d.restHours,
      limitHours: d.dailyLimitHours,
    }));

    const trips = toCamelCaseDeep<ApiShipment[]>(tripsRes.data.data ?? []).map(mapApiTrip);

    return {
      driver: mapApiDriver(drvRaw, violations, hosWeekly),
      trips,
    };
  },

  /** POST /api/v1/drivers */
  createDriver: async (input: DriverInput): Promise<Driver> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const depot = mockDb.depots.find((d) => d.id === input.depotId) ?? mockDb.depots[0];
        const vehicle = input.assignedVehicleId
          ? mockDb.vehicles.find((v) => v.id === input.assignedVehicleId) ?? null
          : null;
        const created: Driver = {
          id: `drv-${Date.now().toString(36)}`,
          name: input.name,
          email: input.email,
          phone: input.phone,
          avatarInitials: initialsFrom(input.name),
          licenseNumber: input.licenseNumber.toUpperCase(),
          licenseClass: input.licenseClass,
          licenseExpiry: input.licenseExpiry,
          availability: input.availability,
          performanceScore: 94,
          onTimeRate: 96.5,
          totalTrips: 0,
          totalKm: 0,
          assignedVehicleId: vehicle?.id ?? null,
          assignedVehiclePlate: vehicle?.plate ?? null,
          depotId: depot.id,
          depotName: depot.name,
          region: depot.region,
          violations: [],
          hosWeekly: [],
        };
        mockDb.drivers.unshift(created);
        return created;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>('/drivers', {
      name: input.name,
      email: input.email,
      phone: input.phone,
      license_number: input.licenseNumber.toUpperCase(),
      license_class: input.licenseClass,
      license_expires_at: input.licenseExpiry,
      status: input.availability,
      depot_id: input.depotId ? Number(input.depotId) : null,
      assigned_vehicle_id: input.assignedVehicleId ? Number(input.assignedVehicleId) : null,
    });
    return mapApiDriver(toCamelCaseDeep<ApiDriverSummary>(res.data.data));
  },

  /** PUT /api/v1/drivers/:id */
  updateDriver: async (id: string, input: Partial<DriverInput>): Promise<Driver> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const idx = mockDb.drivers.findIndex((d) => d.id === id);
        if (idx === -1) throw new ApiError(`Driver "${id}" not found.`, 404, 'NOT_FOUND');
        mockDb.drivers[idx] = { ...mockDb.drivers[idx], ...input };
        return mockDb.drivers[idx];
      });
    }

    const payload: Record<string, unknown> = {};
    if (input.name !== undefined) payload.name = input.name;
    if (input.phone !== undefined) payload.phone = input.phone;
    if (input.licenseNumber !== undefined) payload.license_number = input.licenseNumber.toUpperCase();
    if (input.licenseClass !== undefined) payload.license_class = input.licenseClass;
    if (input.licenseExpiry !== undefined) payload.license_expires_at = input.licenseExpiry;
    if (input.availability !== undefined) payload.status = input.availability;
    if (input.depotId !== undefined) payload.depot_id = input.depotId ? Number(input.depotId) : null;
    if (input.assignedVehicleId !== undefined) {
      payload.assigned_vehicle_id = input.assignedVehicleId
        ? Number(input.assignedVehicleId)
        : null;
    }

    const res = await apiClient.put<LaravelEnvelope<unknown>>(`/drivers/${id}`, payload);
    return mapApiDriver(toCamelCaseDeep<ApiDriverSummary>(res.data.data));
  },

  /** PATCH /api/v1/drivers/:id/violations/:violationId/resolve */
  resolveViolation: async (driverId: string, violationId: string): Promise<void> => {
    if (USE_MOCKS) {
      await mockRequest(() => {
        const driver = mockDb.drivers.find((d) => d.id === driverId);
        if (!driver) throw new ApiError(`Driver "${driverId}" not found.`, 404, 'NOT_FOUND');
        driver.violations = driver.violations.map((v) =>
          v.id === violationId ? { ...v, resolved: true } : v,
        );
      });
      return;
    }

    await apiClient.patch(`/drivers/${driverId}/violations/${violationId}/resolve`);
  },
};
