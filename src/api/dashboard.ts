import type { ActivityEvent, AlertItem, Geofence, Vehicle } from '@/types';
import type {
  ApiActivity,
  ApiAlert,
  ApiDashboardKpis,
  ApiGeofence,
} from '@/types/api';
import {
  apiClient,
  mockRequest,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
} from './client';
import { mockDb } from './mockDb';
import { trackingApi } from './tracking';
import { vehiclesApi } from './vehicles';
import { useAuthStore } from '@/stores/useAuthStore';

export interface DashboardSummary {
  kpis: {
    activeTrucks: number;
    totalTrucks: number;
    activeTrucksTrend: number;
    onTimeDeliveryPct: number;
    onTimeTrend: number;
    totalWeightKg: number;
    weightTrend: number;
    openAlerts: number;
    alertsTrend: number;
    fuelCostUsd: number;
    fuelTrend: number;
    revenueUsd: number;
    revenueTrend: number;
  };
  deliveryStatus: Array<{
    name: string;
    status: string;
    value: number;
    color: string;
  }>;
  weeklyShipments: Array<{
    day: string;
    delivered: number;
    inTransit: number;
    delayed: number;
  }>;
  liveVehicles: Vehicle[];
  geofences: Geofence[];
  recentActivity: ActivityEvent[];
  topAlerts: AlertItem[];
}

const STATUS_META: Record<string, { name: string; color: string }> = {
  delivered: { name: 'Delivered', color: '#84CC16' },
  in_transit: { name: 'In Transit', color: '#7C3AED' },
  loading: { name: 'Loading', color: '#0EA5E9' },
  scheduled: { name: 'Scheduled', color: '#A78BFA' },
  queued: { name: 'Queued', color: '#94A3B8' },
  delayed: { name: 'Delayed', color: '#EF4444' },
  cancelled: { name: 'Cancelled', color: '#64748B' },
};

function mapAlertCategory(type: string): AlertItem['category'] {
  if (type.includes('fuel')) return 'fuel';
  if (type.includes('maintenance')) return 'maintenance';
  if (type.includes('document') || type.includes('license')) return 'document';
  if (type.includes('geofence')) return 'geofence';
  return 'delay';
}

function mapActivityType(logName: string): ActivityEvent['type'] {
  if (logName.includes('dispatch')) return 'dispatch';
  if (logName.includes('maint')) return 'maintenance';
  if (logName.includes('fuel')) return 'fuel';
  if (logName.includes('driver')) return 'driver';
  return 'shipment';
}

export const dashboardApi = {
  /** Aggregates Laravel /dashboard/kpis, /shipments-by-status, /weekly-shipments, /activity, /alerts, /vehicles, /geofences */
  getSummary: async (region: 'ALL' | 'EU' | 'US' = 'ALL', days = 30): Promise<DashboardSummary> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const vehicles =
          region === 'ALL'
            ? mockDb.vehicles
            : mockDb.vehicles.filter((v) => v.region === region);
        const shipments =
          region === 'ALL'
            ? mockDb.shipments
            : mockDb.shipments.filter((s) => s.region === region);

        const activeTrucks = vehicles.filter((v) =>
          ['active', 'in_transit', 'loading'].includes(v.status),
        ).length;
        const delivered = shipments.filter((s) => s.status === 'delivered').length;
        const delayed = shipments.filter((s) => s.status === 'delayed').length;
        const inTransit = shipments.filter((s) => s.status === 'in_transit').length;
        const loading = shipments.filter((s) => s.status === 'loading').length;
        const scheduled = shipments.filter((s) => s.status === 'scheduled').length;
        const queued = shipments.filter((s) => s.status === 'queued').length;
        const completedPool = delivered + delayed;

        const vehicleIds = new Set(vehicles.map((v) => v.id));
        const fuelCostUsd = Math.round(
          mockDb.fuelEntries
            .filter((f) => vehicleIds.has(f.vehicleId))
            .reduce((sum, f) => sum + f.totalCostUsd, 0),
        );

        const multiplier = region === 'ALL' ? 1 : 0.52;
        return {
          kpis: {
            activeTrucks,
            totalTrucks: vehicles.length,
            activeTrucksTrend: 6.4,
            onTimeDeliveryPct:
              completedPool > 0 ? Number(((delivered / completedPool) * 100).toFixed(1)) : 96.4,
            onTimeTrend: 2.1,
            totalWeightKg: shipments.reduce((sum, s) => sum + s.weightKg, 0),
            weightTrend: 8.7,
            openAlerts: mockDb.alerts.filter((a) => !a.read).length,
            alertsTrend: -14.2,
            fuelCostUsd,
            fuelTrend: -3.4,
            revenueUsd: shipments.reduce((sum, s) => sum + s.revenueUsd, 0),
            revenueTrend: 11.8,
          },
          deliveryStatus: [
            { name: 'Delivered', status: 'delivered', value: delivered, color: '#84CC16' },
            { name: 'In Transit', status: 'in_transit', value: inTransit, color: '#7C3AED' },
            { name: 'Loading', status: 'loading', value: loading, color: '#0EA5E9' },
            { name: 'Scheduled', status: 'scheduled', value: scheduled, color: '#A78BFA' },
            { name: 'Queued', status: 'queued', value: queued, color: '#94A3B8' },
            { name: 'Delayed', status: 'delayed', value: delayed, color: '#EF4444' },
          ],
          weeklyShipments: [
            { day: 'Mon', delivered: Math.round(18 * multiplier), inTransit: Math.round(7 * multiplier), delayed: Math.max(1, Math.round(2 * multiplier)) },
            { day: 'Tue', delivered: Math.round(22 * multiplier), inTransit: Math.round(9 * multiplier), delayed: Math.round(1 * multiplier) },
            { day: 'Wed', delivered: Math.round(19 * multiplier), inTransit: Math.round(11 * multiplier), delayed: Math.max(1, Math.round(2 * multiplier)) },
            { day: 'Thu', delivered: Math.round(26 * multiplier), inTransit: Math.round(8 * multiplier), delayed: Math.round(1 * multiplier) },
            { day: 'Fri', delivered: Math.round(29 * multiplier), inTransit: Math.round(12 * multiplier), delayed: Math.max(1, Math.round(3 * multiplier)) },
            { day: 'Sat', delivered: Math.round(16 * multiplier), inTransit: Math.round(6 * multiplier), delayed: Math.round(1 * multiplier) },
            { day: 'Sun', delivered: Math.round(12 * multiplier), inTransit: Math.round(5 * multiplier), delayed: 0 },
          ],
          liveVehicles: vehicles,
          geofences:
            region === 'ALL'
              ? mockDb.geofences
              : mockDb.geofences.filter((g) => (region === 'EU' ? g.lng > -10 : g.lng < -10)),
          recentActivity: mockDb.activities,
          topAlerts: mockDb.alerts.filter((a) => !a.read),
        };
      });
    }

    const regionParam = region === 'ALL' ? undefined : region;
    const auth = useAuthStore.getState();
    const canViewVehicles = auth.can('vehicles.view');
    const canViewTracking = auth.can('tracking.view');

    const liveVehiclesPromise: Promise<Vehicle[]> = canViewVehicles
      ? vehiclesApi
          .list({
            page: 1,
            perPage: 100,
            filter: region === 'ALL' ? {} : { region },
          })
          .then((res) => res.data)
      : canViewTracking
        ? trackingApi
            .getLiveTracking()
            .then((res) =>
              res.vehicles
                .map((item) => item.vehicle)
                .filter((v) => (region === 'ALL' ? true : v.region === region)),
            )
        : Promise.resolve([]);

    const geofencesPromise: Promise<ApiGeofence[]> = canViewTracking
      ? apiClient
          .get<LaravelEnvelope<unknown[]>>('/geofences', { params: { per_page: 50 } })
          .then((res) => toCamelCaseDeep<ApiGeofence[]>(res.data.data ?? []))
      : Promise.resolve([]);

    const [kpisRes, statusRes, weeklyRes, activityRes, alertsRes, liveVehicles, geofencesRaw] =
      await Promise.all([
        apiClient.get<LaravelEnvelope<unknown>>('/dashboard/kpis', {
          params: { days, region: regionParam },
        }),
        apiClient.get<LaravelEnvelope<Array<{ status: string; count: number }>>>(
          '/dashboard/shipments-by-status',
          { params: { region: regionParam } },
        ),
        apiClient.get<LaravelEnvelope<unknown[]>>('/dashboard/weekly-shipments', {
          params: { region: regionParam },
        }),
        apiClient.get<LaravelEnvelope<unknown[]>>('/dashboard/activity', { params: { limit: 8 } }),
        apiClient.get<LaravelEnvelope<unknown[]>>('/dashboard/alerts', { params: { limit: 8 } }),
        liveVehiclesPromise,
        geofencesPromise,
      ]);

    const kpis = toCamelCaseDeep<ApiDashboardKpis>(kpisRes.data.data);
    const statusList = statusRes.data.data ?? [];
    const weeklyRaw = toCamelCaseDeep<
      Array<{ day: string; delivered: number; inTransit: number; delayed: number }>
    >(weeklyRes.data.data ?? []);
    const activitiesRaw = toCamelCaseDeep<ApiActivity[]>(activityRes.data.data ?? []);
    const alertsRaw = toCamelCaseDeep<ApiAlert[]>(alertsRes.data.data ?? []);

    const geofences: Geofence[] = geofencesRaw
      .map((g) => ({
        id: String(g.id),
        name: g.name,
        type: (['depot', 'warehouse', 'restricted', 'customer'].includes(g.type)
          ? g.type
          : 'depot') as Geofence['type'],
        lat: g.centerLat,
        lng: g.centerLng,
        radiusMeters: g.radiusM,
        color: g.color,
      }))
      .filter((g) => (region === 'ALL' ? true : region === 'EU' ? g.lng > -10 : g.lng < -10));

    return {
      kpis: {
        activeTrucks: kpis.activeTrucks.value,
        totalTrucks: kpis.activeTrucks.total,
        activeTrucksTrend: kpis.activeTrucks.trendPercent,
        onTimeDeliveryPct: kpis.onTimeRate.value,
        onTimeTrend: kpis.onTimeRate.trendPercent,
        totalWeightKg: kpis.totalWeightKg.value,
        weightTrend: kpis.totalWeightKg.trendPercent,
        openAlerts: kpis.openAlerts.value,
        alertsTrend: kpis.openAlerts.trendPercent,
        fuelCostUsd: kpis.fuelCost.value,
        fuelTrend: kpis.fuelCost.trendPercent,
        revenueUsd: kpis.revenue.value,
        revenueTrend: kpis.revenue.trendPercent,
      },
      deliveryStatus: statusList
        .filter((s) => s.status !== 'cancelled' || s.count > 0)
        .map((s) => ({
          status: s.status,
          name: STATUS_META[s.status]?.name ?? s.status,
          value: s.count,
          color: STATUS_META[s.status]?.color ?? '#94A3B8',
        })),
      weeklyShipments: weeklyRaw.map((w) => ({
        day: w.day,
        delivered: w.delivered,
        inTransit: w.inTransit,
        delayed: w.delayed,
      })),
      liveVehicles,
      geofences,
      recentActivity: activitiesRaw.map((a) => ({
        id: String(a.id),
        actor: a.causer?.name ?? 'System',
        action: a.event ?? 'updated',
        target: a.description,
        timestamp: new Date(a.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        type: mapActivityType(a.logName),
      })),
      topAlerts: alertsRaw.map((a) => ({
        id: String(a.id),
        title: a.type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        description: a.message,
        severity: a.severity,
        category: mapAlertCategory(a.type),
        entityId: a.vehicleId
          ? String(a.vehicleId)
          : a.shipmentId
            ? String(a.shipmentId)
            : a.driverId
              ? String(a.driverId)
              : '',
        entityLabel: a.vehiclePlate ?? a.shipmentReference ?? a.type,
        createdAt: a.createdAt,
        read: a.resolvedAt !== null,
      })),
    };
  },

  /** Lightweight alerts feed for Header notification bell */
  getAlerts: async (limit = 10): Promise<AlertItem[]> => {
    if (USE_MOCKS) {
      return mockRequest(() => mockDb.alerts.filter((a) => !a.read).slice(0, limit));
    }

    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/dashboard/alerts', {
      params: { limit },
    });
    const alertsRaw = toCamelCaseDeep<ApiAlert[]>(res.data.data ?? []);
    return alertsRaw.map((a) => ({
      id: String(a.id),
      title: a.type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      description: a.message,
      severity: a.severity,
      category: mapAlertCategory(a.type),
      entityId: a.vehicleId
        ? String(a.vehicleId)
        : a.shipmentId
          ? String(a.shipmentId)
          : a.driverId
            ? String(a.driverId)
            : '',
      entityLabel: a.vehiclePlate ?? a.shipmentReference ?? a.type,
      createdAt: a.createdAt,
      read: a.resolvedAt !== null,
    }));
  },

  /** PATCH /api/v1/alerts/:id/resolve */
  resolveAlert: async (alertId: string): Promise<{ id: string; resolvedAt: string }> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const target = mockDb.alerts.find((a) => a.id === alertId);
        if (target) {
          target.read = true;
        }
        return { id: alertId, resolvedAt: new Date().toISOString() };
      });
    }

    const res = await apiClient.patch<LaravelEnvelope<unknown>>(`/alerts/${alertId}/resolve`);
    const resolved = toCamelCaseDeep<ApiAlert>(res.data.data);
    return {
      id: String(resolved.id),
      resolvedAt: resolved.resolvedAt ?? new Date().toISOString(),
    };
  },
};
