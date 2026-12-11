import type {
  MaintenanceCalendarEvent,
  MaintenanceOrder,
  MaintenanceSchedule,
  ServiceReminder,
  WorkOrderStatus,
} from '@/types';
import type { ApiMaintenanceSchedule, ApiWorkOrder } from '@/types/api';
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

export interface CreateWorkOrderInput {
  vehicleId: string;
  title: string;
  category: MaintenanceOrder['category'];
  priority: MaintenanceOrder['priority'];
  scheduledDate: string;
  costUsd: number;
  vendor: string;
  mechanic: string;
  notes: string;
}

export interface MaintenanceScheduleInput {
  vehicleId: string;
  type: string;
  intervalKm: number;
  intervalDays: number;
  lastDoneAt?: string | null;
  lastDoneOdometerKm?: number;
  nextDueAt?: string | null;
  nextDueKm?: number;
}

export interface MaintenancePayload {
  orders: MaintenanceOrder[];
  reminders: ServiceReminder[];
  costByVehicle: Array<{ plate: string; costUsd: number }>;
}

const mockSchedulesStore: MaintenanceSchedule[] = mockDb.serviceReminders.map((rem) => {
  const days = daysUntil(rem.dueDate);
  const remainingKm = rem.dueKm - rem.currentKm;
  return {
    id: rem.id,
    publicId: rem.id,
    vehicleId: rem.vehicleId,
    vehiclePlate: rem.vehiclePlate,
    vehicleOdometerKm: rem.currentKm,
    type: rem.serviceType,
    intervalKm: 30000,
    intervalDays: 180,
    lastDoneAt: new Date(Date.now() - 120 * 86400_000).toISOString().slice(0, 10),
    lastDoneOdometerKm: Math.max(0, rem.dueKm - 30000),
    nextDueAt: rem.dueDate,
    nextDueKm: rem.dueKm,
    remainingKm,
    daysRemaining: days,
    severity: rem.severity,
  };
});

function computeScheduleSeverity(
  remainingKm: number | null,
  daysRemaining: number | null,
): MaintenanceSchedule['severity'] {
  if ((remainingKm !== null && remainingKm <= 0) || (daysRemaining !== null && daysRemaining <= 0)) {
    return 'overdue';
  }
  if ((remainingKm !== null && remainingKm <= 3000) || (daysRemaining !== null && daysRemaining <= 14)) {
    return 'due_soon';
  }
  return 'ok';
}

function mapApiWorkOrder(raw: ApiWorkOrder): MaintenanceOrder {
  const categories: MaintenanceOrder['category'][] = [
    'Engine',
    'Brakes',
    'Tires',
    'Electrical',
    'Preventive',
    'Refrigeration',
  ];
  return {
    id: String(raw.id),
    code: raw.code,
    vehicleId: String(raw.vehicleId),
    vehiclePlate: raw.vehicle?.plate ?? `VEH-${raw.vehicleId}`,
    title: raw.title,
    category: categories.includes(raw.category as MaintenanceOrder['category'])
      ? (raw.category as MaintenanceOrder['category'])
      : 'Preventive',
    status: raw.status,
    priority: raw.priority,
    scheduledDate: (raw.scheduledAt ?? raw.openedAt).slice(0, 10),
    completedDate: raw.closedAt ? raw.closedAt.slice(0, 10) : null,
    costUsd: raw.cost,
    vendor: raw.vendor ?? 'Waygrid Workshop',
    mechanic: raw.mechanic ?? 'Lead Mechanic',
    odometerKm: 0,
    notes: raw.notes ?? '',
  };
}

function mapApiSchedule(raw: ApiMaintenanceSchedule): MaintenanceSchedule {
  return {
    id: String(raw.id),
    publicId: raw.publicId,
    vehicleId: String(raw.vehicleId),
    vehiclePlate: raw.vehiclePlate ?? `VEH-${raw.vehicleId}`,
    vehicleOdometerKm: raw.vehicleOdometerKm ?? 0,
    type: raw.type,
    intervalKm: raw.intervalKm,
    intervalDays: raw.intervalDays,
    lastDoneAt: raw.lastDoneAt ? raw.lastDoneAt.slice(0, 10) : null,
    lastDoneOdometerKm: raw.lastDoneOdometerKm,
    nextDueAt: raw.nextDueAt ? raw.nextDueAt.slice(0, 10) : null,
    nextDueKm: raw.nextDueKm,
    remainingKm: raw.remainingKm,
    daysRemaining: raw.daysRemaining,
    severity: raw.severity,
  };
}

export const maintenanceApi = {
  /** GET /api/v1/work-orders + /maintenance/reminders + /maintenance/cost-per-vehicle */
  getMaintenanceOverview: async (): Promise<MaintenancePayload> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const costMap = new Map<string, number>();
        for (const wo of mockDb.maintenanceOrders) {
          costMap.set(wo.vehiclePlate, (costMap.get(wo.vehiclePlate) ?? 0) + wo.costUsd);
        }
        const reminders: ServiceReminder[] = mockSchedulesStore
          .filter((s) => s.severity !== 'ok')
          .map((s) => ({
            id: s.id,
            vehicleId: s.vehicleId,
            vehiclePlate: s.vehiclePlate,
            serviceType: s.type,
            dueKm: s.nextDueKm,
            currentKm: s.vehicleOdometerKm,
            dueDate: s.nextDueAt ?? new Date().toISOString().slice(0, 10),
            severity: s.severity,
          }));
        return {
          orders: mockDb.maintenanceOrders,
          reminders: reminders.length > 0 ? reminders : mockDb.serviceReminders,
          costByVehicle: Array.from(costMap.entries())
            .map(([plate, costUsd]) => ({ plate, costUsd }))
            .sort((a, b) => b.costUsd - a.costUsd)
            .slice(0, 8),
        };
      });
    }

    const [ordersRes, remindersRes, costRes] = await Promise.all([
      apiClient.get<LaravelEnvelope<unknown[]>>('/work-orders', { params: { per_page: 100 } }),
      apiClient.get<LaravelEnvelope<unknown[]>>('/maintenance/reminders'),
      apiClient.get<LaravelEnvelope<Array<{ plate: string; total_cost: number }>>>(
        '/maintenance/cost-per-vehicle',
      ),
    ]);

    const orders = toCamelCaseDeep<ApiWorkOrder[]>(ordersRes.data.data ?? []).map(mapApiWorkOrder);
    const remindersRaw = toCamelCaseDeep<ApiMaintenanceSchedule[]>(remindersRes.data.data ?? []);
    const costRaw = toCamelCaseDeep<Array<{ plate: string; totalCost: number }>>(
      costRes.data.data ?? [],
    );

    const reminders: ServiceReminder[] = remindersRaw.map((r) => ({
      id: String(r.id),
      vehicleId: String(r.vehicleId),
      vehiclePlate: r.vehiclePlate ?? `VEH-${r.vehicleId}`,
      serviceType: r.type,
      dueKm: r.nextDueKm,
      currentKm: r.vehicleOdometerKm ?? 0,
      dueDate: (r.nextDueAt ?? new Date().toISOString()).slice(0, 10),
      severity: r.severity,
    }));

    return {
      orders,
      reminders,
      costByVehicle: costRaw.map((c) => ({ plate: c.plate, costUsd: c.totalCost })),
    };
  },

  /** GET /api/v1/maintenance/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD */
  getCalendar: async (from: string, to: string): Promise<MaintenanceCalendarEvent[]> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const orderEvents: MaintenanceCalendarEvent[] = mockDb.maintenanceOrders
          .filter((wo) => wo.scheduledDate >= from && wo.scheduledDate <= to)
          .map((wo) => ({
            id: wo.id,
            source: 'work_order',
            title: wo.title,
            code: wo.code,
            vehiclePlate: wo.vehiclePlate,
            status: wo.status,
            date: wo.scheduledDate,
          }));

        const scheduleEvents: MaintenanceCalendarEvent[] = mockSchedulesStore
          .filter((s) => Boolean(s.nextDueAt) && s.nextDueAt! >= from && s.nextDueAt! <= to)
          .map((s) => ({
            id: s.id,
            source: 'schedule',
            title: s.type,
            code: null,
            vehiclePlate: s.vehiclePlate,
            status: 'scheduled',
            date: s.nextDueAt!,
          }));

        return [...orderEvents, ...scheduleEvents].sort((a, b) => a.date.localeCompare(b.date));
      });
    }

    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/maintenance/calendar', {
      params: { from, to },
    });

    const raw = toCamelCaseDeep<
      Array<{
        id: string | number;
        source: 'work_order' | 'schedule';
        title: string;
        code: string | null;
        vehiclePlate: string | null;
        status: string;
        date: string | null;
      }>
    >(res.data.data ?? []);

    return raw
      .filter((e) => Boolean(e.date))
      .map((e) => ({
        id: String(e.id),
        source: e.source === 'schedule' ? 'schedule' : 'work_order',
        title: e.title,
        code: e.code ?? null,
        vehiclePlate: e.vehiclePlate ?? 'Vehicle',
        status: e.status,
        date: String(e.date).slice(0, 10),
      }));
  },

  /** GET /api/v1/maintenance-schedules */
  listSchedules: async (): Promise<MaintenanceSchedule[]> => {
    if (USE_MOCKS) {
      return mockRequest(() =>
        [...mockSchedulesStore].sort((a, b) =>
          (a.nextDueAt ?? '9999-12-31').localeCompare(b.nextDueAt ?? '9999-12-31'),
        ),
      );
    }

    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/maintenance-schedules', {
      params: { per_page: 100, sort: 'next_due_at' },
    });
    return toCamelCaseDeep<ApiMaintenanceSchedule[]>(res.data.data ?? []).map(mapApiSchedule);
  },

  /** POST /api/v1/maintenance-schedules */
  createSchedule: async (input: MaintenanceScheduleInput): Promise<MaintenanceSchedule> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const vehicle = mockDb.vehicles.find((v) => v.id === input.vehicleId);
        if (!vehicle) throw new ApiError('Vehicle not found.', 404, 'NOT_FOUND');

        const lastDoneAt = input.lastDoneAt || new Date().toISOString().slice(0, 10);
        const lastOdo = input.lastDoneOdometerKm ?? vehicle.odometerKm;
        const nextDueAt =
          input.nextDueAt ||
          new Date(new Date(lastDoneAt).getTime() + input.intervalDays * 86400_000)
            .toISOString()
            .slice(0, 10);
        const nextDueKm = input.nextDueKm ?? lastOdo + input.intervalKm;
        const remainingKm = nextDueKm - vehicle.odometerKm;
        const daysRemaining = daysUntil(nextDueAt);

        const created: MaintenanceSchedule = {
          id: `ms-${Date.now().toString(36)}`,
          publicId: `ms-${Date.now().toString(36)}`,
          vehicleId: vehicle.id,
          vehiclePlate: vehicle.plate,
          vehicleOdometerKm: vehicle.odometerKm,
          type: input.type,
          intervalKm: input.intervalKm,
          intervalDays: input.intervalDays,
          lastDoneAt,
          lastDoneOdometerKm: lastOdo,
          nextDueAt,
          nextDueKm,
          remainingKm,
          daysRemaining,
          severity: computeScheduleSeverity(remainingKm, daysRemaining),
        };
        mockSchedulesStore.unshift(created);
        return created;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>('/maintenance-schedules', {
      vehicle_id: Number(input.vehicleId),
      type: input.type,
      interval_km: Number(input.intervalKm),
      interval_days: Number(input.intervalDays),
      last_done_at: input.lastDoneAt || null,
      last_done_odometer_km:
        input.lastDoneOdometerKm !== undefined ? Number(input.lastDoneOdometerKm) : undefined,
      next_due_at: input.nextDueAt || null,
      next_due_km: input.nextDueKm !== undefined ? Number(input.nextDueKm) : undefined,
    });
    return mapApiSchedule(toCamelCaseDeep<ApiMaintenanceSchedule>(res.data.data));
  },

  /** PUT /api/v1/maintenance-schedules/:id */
  updateSchedule: async (
    id: string,
    input: Partial<MaintenanceScheduleInput>,
  ): Promise<MaintenanceSchedule> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const idx = mockSchedulesStore.findIndex((s) => s.id === id);
        if (idx === -1) throw new ApiError('Maintenance schedule not found.', 404, 'NOT_FOUND');
        const current = mockSchedulesStore[idx];
        const nextDueAt = input.nextDueAt !== undefined ? input.nextDueAt : current.nextDueAt;
        const nextDueKm = input.nextDueKm !== undefined ? input.nextDueKm : current.nextDueKm;
        const remainingKm = nextDueKm - current.vehicleOdometerKm;
        const daysRemaining = nextDueAt ? daysUntil(nextDueAt) : null;

        const updated: MaintenanceSchedule = {
          ...current,
          type: input.type ?? current.type,
          intervalKm: input.intervalKm ?? current.intervalKm,
          intervalDays: input.intervalDays ?? current.intervalDays,
          lastDoneAt: input.lastDoneAt !== undefined ? input.lastDoneAt : current.lastDoneAt,
          lastDoneOdometerKm: input.lastDoneOdometerKm ?? current.lastDoneOdometerKm,
          nextDueAt,
          nextDueKm,
          remainingKm,
          daysRemaining,
          severity: computeScheduleSeverity(remainingKm, daysRemaining),
        };
        mockSchedulesStore[idx] = updated;
        return updated;
      });
    }

    const payload: Record<string, unknown> = {};
    if (input.type !== undefined) payload.type = input.type;
    if (input.intervalKm !== undefined) payload.interval_km = Number(input.intervalKm);
    if (input.intervalDays !== undefined) payload.interval_days = Number(input.intervalDays);
    if (input.lastDoneAt !== undefined) payload.last_done_at = input.lastDoneAt || null;
    if (input.lastDoneOdometerKm !== undefined) {
      payload.last_done_odometer_km = Number(input.lastDoneOdometerKm);
    }
    if (input.nextDueAt !== undefined) payload.next_due_at = input.nextDueAt || null;
    if (input.nextDueKm !== undefined) payload.next_due_km = Number(input.nextDueKm);

    const res = await apiClient.put<LaravelEnvelope<unknown>>(
      `/maintenance-schedules/${id}`,
      payload,
    );
    return mapApiSchedule(toCamelCaseDeep<ApiMaintenanceSchedule>(res.data.data));
  },

  /** DELETE /api/v1/maintenance-schedules/:id */
  deleteSchedule: async (id: string): Promise<{ deletedId: string }> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const idx = mockSchedulesStore.findIndex((s) => s.id === id);
        if (idx !== -1) mockSchedulesStore.splice(idx, 1);
        return { deletedId: id };
      });
    }

    await apiClient.delete(`/maintenance-schedules/${id}`);
    return { deletedId: id };
  },

  /** POST /api/v1/work-orders */
  createWorkOrder: async (input: CreateWorkOrderInput): Promise<MaintenanceOrder> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const vehicle = mockDb.vehicles.find((v) => v.id === input.vehicleId);
        if (!vehicle) throw new ApiError('Vehicle not found.', 404, 'NOT_FOUND');
        const created: MaintenanceOrder = {
          id: `wo-${Date.now().toString(36)}`,
          code: `WO-2026-${109 + mockDb.maintenanceOrders.length}`,
          vehicleId: vehicle.id,
          vehiclePlate: vehicle.plate,
          title: input.title,
          category: input.category,
          status: 'open',
          priority: input.priority,
          scheduledDate: input.scheduledDate,
          completedDate: null,
          costUsd: input.costUsd,
          vendor: input.vendor,
          mechanic: input.mechanic,
          odometerKm: vehicle.odometerKm,
          notes: input.notes,
        };
        mockDb.maintenanceOrders.unshift(created);
        return created;
      });
    }

    const res = await apiClient.post<LaravelEnvelope<unknown>>('/work-orders', {
      vehicle_id: Number(input.vehicleId),
      title: input.title,
      category: input.category,
      priority: input.priority,
      scheduled_at: input.scheduledDate,
      cost: input.costUsd,
      vendor: input.vendor,
      mechanic: input.mechanic,
      notes: input.notes,
    });
    return mapApiWorkOrder(toCamelCaseDeep<ApiWorkOrder>(res.data.data));
  },

  /** PATCH /api/v1/work-orders/:id */
  updateOrderStatus: async (
    orderId: string,
    status: WorkOrderStatus,
  ): Promise<MaintenanceOrder> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const order = mockDb.maintenanceOrders.find((o) => o.id === orderId);
        if (!order) throw new ApiError('Work order not found.', 404, 'NOT_FOUND');
        order.status = status;
        order.completedDate = status === 'done' ? new Date().toISOString().slice(0, 10) : null;
        return order;
      });
    }

    const res = await apiClient.patch<LaravelEnvelope<unknown>>(`/work-orders/${orderId}`, {
      status,
    });
    return mapApiWorkOrder(toCamelCaseDeep<ApiWorkOrder>(res.data.data));
  },
};
