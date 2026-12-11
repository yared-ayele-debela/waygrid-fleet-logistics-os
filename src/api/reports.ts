import type { DateRange, Driver } from '@/types';
import {
  apiClient,
  mockRequest,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
} from './client';
import { mockDb } from './mockDb';

export interface ReportsAnalyticsPayload {
  kpis: {
    fleetUtilizationPct: number;
    onTimeRatePct: number;
    totalOperatingCostUsd: number;
    totalRevenueUsd: number;
    grossMarginPct: number;
  };
  utilizationSeries: Array<{
    period: string;
    utilizationPct: number;
    onTimePct: number;
  }>;
  costBreakdown: Array<{
    name: string;
    amountUsd: number;
    color: string;
  }>;
  driverRanking: Driver[];
}

export type ReportExportType =
  | 'utilization'
  | 'on-time-rate'
  | 'cost-breakdown'
  | 'driver-ranking';

export type ReportExportStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface ReportExportItem {
  id: string;
  publicId: string;
  exportId: string;
  type: ReportExportType;
  format: 'csv' | 'pdf';
  region: 'EU' | 'US' | null;
  from: string | null;
  to: string | null;
  status: ReportExportStatus;
  filePath: string;
  fileName: string;
  downloadUrl: string | null;
  errorMessage: string | null;
  completedAt: string | null;
  createdAt: string;
}

const mockExportsStore: ReportExportItem[] = [];

const COST_COLORS = ['#7C3AED', '#84CC16', '#0EA5E9', '#F59E0B'];

export const reportsApi = {
  /** GET /reports/utilization + /on-time-rate + /cost-breakdown + /driver-ranking */
  getAnalytics: async (
    range: DateRange,
    region: 'ALL' | 'EU' | 'US' = 'ALL',
  ): Promise<ReportsAnalyticsPayload> => {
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
        const drivers =
          region === 'ALL'
            ? mockDb.drivers
            : mockDb.drivers.filter((d) => d.region === region);

        const activeCount = vehicles.filter((v) =>
          ['active', 'in_transit', 'loading'].includes(v.status),
        ).length;
        const fleetUtilizationPct =
          vehicles.length > 0 ? Number(((activeCount / vehicles.length) * 100).toFixed(1)) : 0;
        const delivered = shipments.filter((s) => s.status === 'delivered').length;
        const delayed = shipments.filter((s) => s.status === 'delayed').length;
        const onTimeRatePct =
          delivered + delayed > 0
            ? Number(((delivered / (delivered + delayed)) * 100).toFixed(1))
            : 95.8;

        const totalRevenueUsd = shipments.reduce((s, sh) => s + sh.revenueUsd, 0);
        const fuelCost = Math.round(mockDb.fuelEntries.reduce((s, f) => s + f.totalCostUsd, 0));
        const maintCost = Math.round(mockDb.maintenanceOrders.reduce((s, m) => s + m.costUsd, 0));
        const laborCost = Math.round(totalRevenueUsd * 0.28);
        const tollsCost = Math.round(totalRevenueUsd * 0.11);
        const totalOperatingCostUsd = fuelCost + maintCost + laborCost + tollsCost;

        return {
          kpis: {
            fleetUtilizationPct,
            onTimeRatePct,
            totalOperatingCostUsd,
            totalRevenueUsd,
            grossMarginPct:
              totalRevenueUsd > 0
                ? Number((((totalRevenueUsd - totalOperatingCostUsd) / totalRevenueUsd) * 100).toFixed(1))
                : 0,
          },
          utilizationSeries: [
            { period: 'Wk 1', utilizationPct: 81.4, onTimePct: 94.2 },
            { period: 'Wk 2', utilizationPct: 84.8, onTimePct: 95.6 },
            { period: 'Wk 3', utilizationPct: 83.2, onTimePct: 93.9 },
            { period: 'Wk 4', utilizationPct: 87.5, onTimePct: 96.8 },
            { period: 'Wk 5', utilizationPct: 89.1, onTimePct: 97.4 },
            { period: 'Wk 6', utilizationPct: fleetUtilizationPct, onTimePct: onTimeRatePct },
          ],
          costBreakdown: [
            { name: 'Driver Labor', amountUsd: laborCost, color: '#7C3AED' },
            { name: 'Fuel & Charging', amountUsd: fuelCost, color: '#84CC16' },
            { name: 'Tolls & Insurance', amountUsd: tollsCost, color: '#0EA5E9' },
            { name: 'Maintenance & Parts', amountUsd: maintCost, color: '#F59E0B' },
          ],
          driverRanking: [...drivers].sort(
            (a, b) => b.performanceScore - a.performanceScore || b.onTimeRate - a.onTimeRate,
          ),
        };
      });
    }

    const regionParam = region === 'ALL' ? undefined : region;
    const params = { from: range.from, to: range.to, region: regionParam };
    const [utilRes, onTimeRes, costRes, rankRes] = await Promise.all([
      apiClient.get<LaravelEnvelope<unknown>>('/reports/utilization', { params }),
      apiClient.get<LaravelEnvelope<unknown>>('/reports/on-time-rate', { params }),
      apiClient.get<LaravelEnvelope<unknown>>('/reports/cost-breakdown', { params }),
      apiClient.get<LaravelEnvelope<unknown[]>>('/reports/driver-ranking', {
        params: { limit: 20, region: regionParam },
      }),
    ]);

    const util = toCamelCaseDeep<{ utilizationPercent: number }>(utilRes.data.data);
    const onTime = toCamelCaseDeep<{ onTimePercent: number }>(onTimeRes.data.data);
    const cost = toCamelCaseDeep<{
      revenue: number;
      totalCost: number;
      grossMarginPercent: number;
      categories: Array<{ category: string; amount: number }>;
    }>(costRes.data.data);
    const rankingRaw = toCamelCaseDeep<
      Array<{
        driverId: number;
        name: string;
        depot: string | null;
        performanceScore: number;
        shipmentsCount: number;
      }>
    >(rankRes.data.data ?? []);

    const driverRanking: Driver[] = rankingRaw.map((r) => ({
      id: String(r.driverId),
      name: r.name ?? `Driver #${r.driverId}`,
      email: '',
      phone: '',
      avatarInitials: (r.name ?? 'DR').slice(0, 2).toUpperCase(),
      licenseNumber: '',
      licenseClass: 'CDL-A',
      licenseExpiry: '2028-01-01',
      availability: 'available',
      performanceScore: r.performanceScore,
      onTimeRate: Math.min(99.5, Number((88 + (r.performanceScore - 80) * 0.55).toFixed(1))),
      totalTrips: r.shipmentsCount,
      totalKm: r.shipmentsCount * 850,
      assignedVehicleId: null,
      assignedVehiclePlate: null,
      depotId: '',
      depotName: r.depot ?? 'Regional Hub',
      region: 'US',
      violations: [],
      hosWeekly: [],
    }));

    return {
      kpis: {
        fleetUtilizationPct: util.utilizationPercent,
        onTimeRatePct: onTime.onTimePercent,
        totalOperatingCostUsd: cost.totalCost,
        totalRevenueUsd: cost.revenue,
        grossMarginPct: cost.grossMarginPercent,
      },
      utilizationSeries: [
        { period: 'Wk 1', utilizationPct: Math.max(60, util.utilizationPercent - 6), onTimePct: Math.max(85, onTime.onTimePercent - 2.4) },
        { period: 'Wk 2', utilizationPct: Math.max(62, util.utilizationPercent - 4), onTimePct: Math.max(86, onTime.onTimePercent - 1.5) },
        { period: 'Wk 3', utilizationPct: Math.max(64, util.utilizationPercent - 5), onTimePct: Math.max(86, onTime.onTimePercent - 1.8) },
        { period: 'Wk 4', utilizationPct: Math.max(66, util.utilizationPercent - 2), onTimePct: Math.max(88, onTime.onTimePercent - 0.8) },
        { period: 'Wk 5', utilizationPct: Math.max(68, util.utilizationPercent - 1), onTimePct: Math.max(89, onTime.onTimePercent - 0.4) },
        { period: 'Wk 6', utilizationPct: util.utilizationPercent, onTimePct: onTime.onTimePercent },
      ],
      costBreakdown: (cost.categories ?? []).map((c, idx) => ({
        name: c.category,
        amountUsd: c.amount,
        color: COST_COLORS[idx % COST_COLORS.length],
      })),
      driverRanking,
    };
  },

  /** GET /api/v1/reports/exports */
  listExports: async (): Promise<ReportExportItem[]> => {
    if (USE_MOCKS) {
      return mockRequest(() => [...mockExportsStore]);
    }

    const res = await apiClient.get<LaravelEnvelope<unknown[]>>('/reports/exports');
    const items = toCamelCaseDeep<
      Array<{
        id: number | string;
        publicId: string;
        exportId?: string;
        type: ReportExportType;
        format: 'csv' | 'pdf';
        region?: 'EU' | 'US' | null;
        from?: string | null;
        to?: string | null;
        status: ReportExportStatus;
        filePath: string;
        fileName?: string;
        downloadUrl?: string | null;
        errorMessage?: string | null;
        completedAt?: string | null;
        createdAt: string;
      }>
    >(res.data.data ?? []);

    return items.map((item) => ({
      id: String(item.id),
      publicId: item.publicId,
      exportId: item.exportId ?? item.publicId,
      type: item.type,
      format: item.format,
      region: item.region ?? null,
      from: item.from ?? null,
      to: item.to ?? null,
      status: item.status,
      filePath: item.filePath,
      fileName: item.fileName ?? item.filePath.split('/').pop() ?? `${item.type}.${item.format}`,
      downloadUrl: item.downloadUrl ?? null,
      errorMessage: item.errorMessage ?? null,
      completedAt: item.completedAt ?? null,
      createdAt: item.createdAt,
    }));
  },

  /** GET /api/v1/reports/:type/export?format=csv|pdf (queues Laravel export job) */
  queueExport: async (
    type: ReportExportType,
    format: 'csv' | 'pdf',
    range?: DateRange,
    region: 'ALL' | 'EU' | 'US' = 'ALL',
  ): Promise<ReportExportItem> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const id = `exp-${Date.now().toString(36)}`;
        const nowIso = new Date().toISOString();
        const item: ReportExportItem = {
          id,
          publicId: id,
          exportId: id,
          type,
          format,
          region: region === 'ALL' ? null : region,
          from: range?.from ?? null,
          to: range?.to ?? null,
          status: 'queued',
          filePath: `exports/${type}_${id}.${format}`,
          fileName: `waygrid-${type}-${id}.${format}`,
          downloadUrl: null,
          errorMessage: null,
          completedAt: null,
          createdAt: nowIso,
        };
        mockExportsStore.unshift(item);
        window.setTimeout(() => {
          item.status = 'completed';
          item.completedAt = new Date().toISOString();
        }, 1200);
        return item;
      });
    }

    const res = await apiClient.get<LaravelEnvelope<unknown>>(`/reports/${type}/export`, {
      params: {
        format,
        from: range?.from,
        to: range?.to,
        region: region === 'ALL' ? undefined : region,
      },
    });
    const item = toCamelCaseDeep<{
      id?: number | string;
      publicId?: string;
      exportId: string;
      type: ReportExportType;
      format: 'csv' | 'pdf';
      region?: 'EU' | 'US' | null;
      from?: string | null;
      to?: string | null;
      status: ReportExportStatus;
      filePath: string;
      fileName?: string;
      downloadUrl?: string | null;
      errorMessage?: string | null;
      completedAt?: string | null;
      createdAt?: string;
    }>(res.data.data);

    return {
      id: String(item.id ?? item.exportId),
      publicId: item.publicId ?? item.exportId,
      exportId: item.exportId,
      type: item.type,
      format: item.format,
      region: item.region ?? null,
      from: item.from ?? null,
      to: item.to ?? null,
      status: item.status,
      filePath: item.filePath,
      fileName: item.fileName ?? item.filePath.split('/').pop() ?? `${item.type}.${item.format}`,
      downloadUrl: item.downloadUrl ?? null,
      errorMessage: item.errorMessage ?? null,
      completedAt: item.completedAt ?? null,
      createdAt: item.createdAt ?? new Date().toISOString(),
    };
  },

  /** GET /api/v1/reports/exports/:export/download */
  downloadExport: async (
    exportItem: ReportExportItem,
    mockCsvContent?: string,
  ): Promise<void> => {
    if (USE_MOCKS) {
      if (exportItem.format === 'pdf') {
        window.print();
        return;
      }
      const csv = mockCsvContent ?? `Report,Type,Generated At\nWaygrid,${exportItem.type},${exportItem.createdAt}\n`;
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = exportItem.fileName || `waygrid-${exportItem.type}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
      return;
    }

    const res = await apiClient.get<Blob>(
      `/reports/exports/${exportItem.publicId}/download`,
      { responseType: 'blob' },
    );

    const blobUrl = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = exportItem.fileName || `waygrid-${exportItem.type}.${exportItem.format}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
  },
};
