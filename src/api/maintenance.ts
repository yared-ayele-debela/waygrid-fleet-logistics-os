import type { MaintenanceOrder, ServiceReminder, WorkOrderStatus } from '@/types';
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

export interface MaintenancePayload {
  orders: MaintenanceOrder[];
  reminders: ServiceReminder[];
  costByVehicle: Array<{ plate: string; costUsd: number }>;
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

export const maintenanceApi = {
  /** GET /api/v1/work-orders + /maintenance/reminders + /maintenance/cost-per-vehicle */
  getMaintenanceOverview: async (): Promise<MaintenancePayload> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const costMap = new Map<string, number>();
        for (const wo of mockDb.maintenanceOrders) {
          costMap.set(wo.vehiclePlate, (costMap.get(wo.vehiclePlate) ?? 0) + wo.costUsd);
        }
        return {
          orders: mockDb.maintenanceOrders,
          reminders: mockDb.serviceReminders,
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
