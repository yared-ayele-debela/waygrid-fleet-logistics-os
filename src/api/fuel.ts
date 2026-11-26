import type { FuelEntry } from '@/types';
import type { ApiFuelLog } from '@/types/api';
import {
  apiClient,
  mockRequest,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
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

export const fuelApi = {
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
