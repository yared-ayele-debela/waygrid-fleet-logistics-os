import type { FuelEntry } from '@/types';
import type { ApiFuelLog } from '@/types/api';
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

export interface CreateFuelEntryInput {
  vehicleId: string;
  driverId: string;
  date: string;
  station: string;
  city: string;
  liters: number;
  pricePerLiterUsd: number;
  odometerKm: number;
  kmSinceLastFill: number;
}

export interface FuelOverviewPayload {
  entries: FuelEntry[];
  costPerKmTrend: Array<{
    date: string;
    costPerKm: number;
    litersPer100Km: number;
  }>;
  summary: {
    totalSpendUsd: number;
    totalLiters: number;
    avgCostPerKm: number;
    avgLitersPer100Km: number;
    anomalyCount: number;
  };
}

function mapApiFuelLog(raw: ApiFuelLog): FuelEntry {
  return {
    id: String(raw.id),
    vehicleId: String(raw.vehicleId),
    vehiclePlate: raw.vehiclePlate ?? `VEH-${raw.vehicleId}`,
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

function mapFuelSortKeyToLaravel(sort?: string): string | undefined {
  if (!sort) return undefined;
  const desc = sort.startsWith('-');
  const raw = sort.replace(/^[-+]/, '');
  const map: Record<string, string> = {
    date: 'filled_at',
    station: 'station',
    liters: 'liters',
    anomaly: 'is_anomaly',
    totalCostUsd: 'cost',
  };
  const col = map[raw] ?? raw;
  return desc ? `-${col}` : col;
}

export const fuelApi = {
  /** GET /api/v1/fuel-logs?filter[is_anomaly]=&sort=&page=&per_page=&q= */
  listLogs: async (params: ListQueryParams = {}): Promise<PaginatedResult<FuelEntry>> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const q = (params.q ?? '').trim().toLowerCase();
        const anomalyFilter = params.filter?.isAnomaly ?? params.filter?.is_anomaly;

        let items = mockDb.fuelEntries.filter((f) => {
          if (anomalyFilter !== undefined && anomalyFilter !== null && anomalyFilter !== '') {
            const wantAnomaly =
              anomalyFilter === true || anomalyFilter === 'true' || anomalyFilter === 'anomaly';
            if (f.anomaly !== wantAnomaly) return false;
          }
          if (q) {
            const hay = `${f.vehiclePlate} ${f.driverName} ${f.station} ${f.city}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        const sortKey = params.sort ?? '-date';
        const desc = sortKey.startsWith('-');
        const key = sortKey.replace(/^[-+]/, '') as keyof FuelEntry;
        items = [...items].sort((a, b) => {
          const av = a[key] ?? '';
          const bv = b[key] ?? '';
          const cmp =
            typeof av === 'number' && typeof bv === 'number'
              ? av - bv
              : typeof av === 'boolean' && typeof bv === 'boolean'
                ? Number(av) - Number(bv)
                : String(av).localeCompare(String(bv), undefined, { numeric: true });
          return desc ? -cmp : cmp;
        });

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
      sort: mapFuelSortKeyToLaravel(params.sort),
    });

    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/fuel-logs', { params: query });
    const rawItems = toCamelCaseDeep<ApiFuelLog[]>(res.data.data ?? []);
    const meta = toCamelCaseDeep<{
      currentPage?: number;
      lastPage?: number;
      perPage?: number;
      total?: number;
      from?: number | null;
      to?: number | null;
    }>(res.data.meta ?? {});

    return {
      data: rawItems.map(mapApiFuelLog),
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

  /** GET /api/v1/fuel-logs + /api/v1/fuel/cost-per-km */
  getFuelOverview: async (): Promise<FuelOverviewPayload> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const entries = [...mockDb.fuelEntries].sort((a, b) => b.date.localeCompare(a.date));
        const totalSpendUsd = entries.reduce((s, e) => s + e.totalCostUsd, 0);
        const totalLiters = entries.reduce((s, e) => s + e.liters, 0);
        const avgCostPerKm =
          entries.length > 0
            ? Number((entries.reduce((s, e) => s + e.costPerKmUsd, 0) / entries.length).toFixed(2))
            : 0;
        const avgLitersPer100Km =
          entries.length > 0
            ? Number((entries.reduce((s, e) => s + e.litersPer100Km, 0) / entries.length).toFixed(1))
            : 0;
        return {
          entries,
          costPerKmTrend: entries.slice(0, 14).reverse().map((e) => ({
            date: e.date.slice(5),
            costPerKm: e.costPerKmUsd,
            litersPer100Km: e.litersPer100Km,
          })),
          summary: {
            totalSpendUsd,
            totalLiters,
            avgCostPerKm,
            avgLitersPer100Km,
            anomalyCount: entries.filter((e) => e.anomaly).length,
          },
        };
      });
    }

    const [logsRes, trendRes] = await Promise.all([
      apiClient.get<LaravelEnvelope<unknown[]>>('/fuel-logs', { params: { per_page: 100 } }),
      apiClient.get<LaravelEnvelope<unknown[]>>('/fuel/cost-per-km'),
    ]);

    const entries = toCamelCaseDeep<ApiFuelLog[]>(logsRes.data.data ?? []).map(mapApiFuelLog);
    const trendRaw = toCamelCaseDeep<
      Array<{ date: string; costPerKm: number; litersPer100km: number }>
    >(trendRes.data.data ?? []);

    const totalSpendUsd = entries.reduce((s, e) => s + e.totalCostUsd, 0);
    const totalLiters = entries.reduce((s, e) => s + e.liters, 0);
    const avgCostPerKm =
      entries.length > 0
        ? Number((entries.reduce((s, e) => s + e.costPerKmUsd, 0) / entries.length).toFixed(2))
        : 0;
    const avgLitersPer100Km =
      entries.length > 0
        ? Number((entries.reduce((s, e) => s + e.litersPer100Km, 0) / entries.length).toFixed(1))
        : 0;

    return {
      entries,
      costPerKmTrend: trendRaw.map((t) => ({
        date: t.date.slice(5),
        costPerKm: t.costPerKm,
        litersPer100Km: t.litersPer100km,
      })),
      summary: {
        totalSpendUsd,
        totalLiters,
        avgCostPerKm,
        avgLitersPer100Km,
        anomalyCount: entries.filter((e) => e.anomaly).length,
      },
    };
  },

  /** POST /api/v1/fuel-logs */
  addFuelEntry: async (input: CreateFuelEntryInput): Promise<FuelEntry> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const vehicle = mockDb.vehicles.find((v) => v.id === input.vehicleId);
        const driver = mockDb.drivers.find((d) => d.id === input.driverId);
        if (!vehicle || !driver) throw new ApiError('Vehicle or driver not found.', 404, 'NOT_FOUND');
        const totalCostUsd = Number((input.liters * input.pricePerLiterUsd).toFixed(2));
        const litersPer100Km = Number(((input.liters / Math.max(1, input.kmSinceLastFill)) * 100).toFixed(1));
        const anomaly = litersPer100Km > 38;
        const created: FuelEntry = {
          id: `fuel-${Date.now().toString(36)}`,
          vehicleId: vehicle.id,
          vehiclePlate: vehicle.plate,
          driverId: driver.id,
          driverName: driver.name,
          date: input.date,
          station: input.station,
          city: input.city,
          liters: input.liters,
          pricePerLiterUsd: input.pricePerLiterUsd,
          totalCostUsd,
          odometerKm: input.odometerKm,
          kmSinceLastFill: input.kmSinceLastFill,
          litersPer100Km,
          costPerKmUsd: Number((totalCostUsd / Math.max(1, input.kmSinceLastFill)).toFixed(2)),
          anomaly,
          anomalyReason: anomaly ? `Efficiency ${litersPer100Km} L/100km exceeds threshold` : null,
        };
        mockDb.fuelEntries.unshift(created);
        return created;
      });
    }

    const totalCost = Number((input.liters * input.pricePerLiterUsd).toFixed(2));
    const res = await apiClient.post<LaravelEnvelope<unknown>>('/fuel-logs', {
      vehicle_id: Number(input.vehicleId),
      driver_id: input.driverId ? Number(input.driverId) : null,
      liters: input.liters,
      cost: totalCost,
      odometer_km: input.odometerKm,
      distance_km: input.kmSinceLastFill,
      station: input.city ? `${input.station} (${input.city})` : input.station,
      filled_at: input.date,
    });
    return mapApiFuelLog(toCamelCaseDeep<ApiFuelLog>(res.data.data));
  },
};
