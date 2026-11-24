import type { DispatchJob, DispatchStatus } from '@/types';
import type { ApiDispatchAssignment, ApiDispatchBoard } from '@/types/api';
import {
  apiClient,
  mockRequest,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
} from './client';
import { ApiError } from './errors';
import { mockDb } from './mockDb';
import { daysUntil } from '@/lib/format';

function mapApiDispatchItem(raw: ApiDispatchAssignment): DispatchJob {
  const shp = raw.shipment;
  return {
    id: String(raw.id),
    shipmentId: String(raw.shipmentId),
    reference: shp?.reference ?? `SHP-${raw.shipmentId}`,
    customer: shp?.customerName ?? 'Enterprise Customer',
    originCity: shp?.origin?.city ?? 'Origin',
    destinationCity: shp?.destination?.city ?? 'Destination',
    status: raw.status,
    priority: 'standard',
    vehicleId: raw.vehicleId ? String(raw.vehicleId) : null,
    vehiclePlate: raw.vehicle?.plate ?? null,
    driverId: raw.driverId ? String(raw.driverId) : null,
    driverName: raw.driver?.name ?? null,
    departureWindow: shp?.scheduledStart ?? raw.createdAt ?? new Date().toISOString(),
    weightKg: shp?.totalWeightKg ?? 0,
    lastSentToDriverAt: raw.sentToDriverAt,
    conflictReason: raw.conflictReason ?? null,
  };
}

let mockDispatchStore: DispatchJob[] | null = null;

function computeMockConflict(job: DispatchJob, all: DispatchJob[]): string | null {
  if (job.status === 'completed') return null;
  if (job.vehicleId) {
    const v = mockDb.vehicles.find((x) => x.id === job.vehicleId);
    if (v && (v.status === 'maintenance' || v.status === 'out_of_service')) {
      return `Vehicle ${v.plate} is currently in ${v.status.replace('_', ' ')}.`;
    }
    const busy = all.find(
      (o) =>
        o.id !== job.id &&
        o.status !== 'completed' &&
        o.status !== 'unassigned' &&
        o.vehicleId === job.vehicleId,
    );
    if (busy) return `Truck double-booked with ${busy.reference}.`;
  }
  if (job.driverId) {
    const d = mockDb.drivers.find((x) => x.id === job.driverId);
    if (d && daysUntil(d.licenseExpiry) < 0) {
      return `Driver ${d.name}'s commercial license is expired.`;
    }
  }
  return null;
}

function getMockStore(): DispatchJob[] {
  if (!mockDispatchStore) {
    mockDispatchStore = mockDb.shipments.slice(0, 20).map((shp, idx) => {
      const status: DispatchStatus =
        shp.status === 'delivered'
          ? 'completed'
          : shp.status === 'in_transit' || shp.status === 'delayed'
            ? 'en_route'
            : shp.status === 'loading' || shp.status === 'scheduled'
              ? 'assigned'
              : 'unassigned';
      return {
        id: `dsp-${shp.id}`,
        shipmentId: shp.id,
        reference: shp.reference,
        customer: shp.customer,
        originCity: shp.origin.city,
        destinationCity: shp.destination.city,
        status,
        priority: idx % 5 === 0 ? 'critical' : idx % 3 === 0 ? 'express' : 'standard',
        vehicleId: status === 'unassigned' ? null : shp.vehicleId,
        vehiclePlate: status === 'unassigned' ? null : shp.vehiclePlate,
        driverId: status === 'unassigned' ? null : shp.driverId,
        driverName: status === 'unassigned' ? null : shp.driverName,
        departureWindow: shp.scheduledDeparture,
        weightKg: shp.weightKg,
        lastSentToDriverAt: status === 'assigned' || status === 'en_route' ? shp.scheduledDeparture : null,
        conflictReason: null,
      };
    });
  }
  for (const job of mockDispatchStore) {
    job.conflictReason = computeMockConflict(job, mockDispatchStore);
  }
  return mockDispatchStore;
}

export const dispatchApi = {
  /** GET /api/v1/dispatch/board */
  listJobs: async (): Promise<DispatchJob[]> => {
    if (USE_MOCKS) {
      return mockRequest(() => getMockStore());
    }

    const res = await apiClient.get<LaravelEnvelope<unknown>>('/dispatch/board');
    const board = toCamelCaseDeep<ApiDispatchBoard>(res.data.data);

    return [
      ...(board.columns?.unassigned ?? []),
      ...(board.columns?.assigned ?? []),
      ...(board.columns?.enRoute ?? []),
      ...(board.columns?.completed ?? []),
    ].map(mapApiDispatchItem);
  },

  /** PATCH /api/v1/dispatch/:id/move */
  moveJob: async (jobId: string, targetStatus: DispatchStatus): Promise<DispatchJob> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const jobs = getMockStore();
        const job = jobs.find((j) => j.id === jobId);
        if (!job) throw new ApiError('Dispatch job not found.', 404, 'NOT_FOUND');
        job.status = targetStatus;
        if (targetStatus === 'unassigned') {
          job.vehicleId = null;
          job.vehiclePlate = null;
          job.driverId = null;
          job.driverName = null;
        }
        return job;
      });
    }

    const res = await apiClient.patch<LaravelEnvelope<unknown>>(`/dispatch/${jobId}/move`, {
      status: targetStatus,
    });
    return mapApiDispatchItem(toCamelCaseDeep<ApiDispatchAssignment>(res.data.data));
  },

  /** POST /api/v1/dispatch/assign */
  assignJob: async (
    jobId: string,
    payload: { shipmentId?: string; vehicleId: string; driverId: string },
  ): Promise<DispatchJob> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const jobs = getMockStore();
        const job = jobs.find((j) => j.id === jobId);
        if (!job) throw new ApiError('Dispatch job not found.', 404, 'NOT_FOUND');
        const v = mockDb.vehicles.find((x) => x.id === payload.vehicleId);
        const d = mockDb.drivers.find((x) => x.id === payload.driverId);
        job.vehicleId = v?.id ?? null;
        job.vehiclePlate = v?.plate ?? null;
        job.driverId = d?.id ?? null;
        job.driverName = d?.name ?? null;
        if (job.status === 'unassigned') job.status = 'assigned';
        job.lastSentToDriverAt = new Date().toISOString();
        return job;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>('/dispatch/assign', {
      shipment_id: Number(payload.shipmentId ?? jobId),
      driver_id: Number(payload.driverId),
      vehicle_id: Number(payload.vehicleId),
    });
    return mapApiDispatchItem(toCamelCaseDeep<ApiDispatchAssignment>(res.data.data));
  },

  /** POST /api/v1/dispatch/:id/resend-to-driver */
  resendToDriver: async (jobId: string): Promise<DispatchJob> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const jobs = getMockStore();
        const job = jobs.find((j) => j.id === jobId);
        if (!job) throw new ApiError('Dispatch job not found.', 404, 'NOT_FOUND');
        job.lastSentToDriverAt = new Date().toISOString();
        return job;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>(
      `/dispatch/${jobId}/resend-to-driver`,
    );
    return mapApiDispatchItem(toCamelCaseDeep<ApiDispatchAssignment>(res.data.data));
  },
};
