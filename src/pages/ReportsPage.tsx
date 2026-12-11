import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  FileDown,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  TrendingUp,
  Truck,
} from 'lucide-react';
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  reportsApi,
  type ReportExportItem,
  type ReportExportStatus,
  type ReportExportType,
} from '@/api/reports';
import {
  useQueueReportExport,
  useReportExports,
  useReportsAnalytics,
} from '@/features/reports/hooks';
import {
  DateRangePicker,
  ErrorState,
  KpiCard,
  SkeletonChart,
  SkeletonKpiGrid,
  StatusBadge,
} from '@/components/shared';
import type { DateRange } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useUIStore } from '@/stores/useUIStore';
import {
  formatCurrency,
  formatDateTime,
  formatDistance,
  formatPercent,
} from '@/lib/format';
import { cn } from '@/lib/cn';

const REPORT_TYPE_LABELS: Record<ReportExportType, string> = {
  'driver-ranking': 'Driver Ranking',
  utilization: 'Fleet Utilization',
  'on-time-rate': 'On-Time Rate',
  'cost-breakdown': 'Cost Breakdown',
};

export function ReportsPage() {
  const navigate = useNavigate();
  const canExportReports = useCan('reports:export');
  const addToast = useUIStore((s) => s.addToast);

  const [region, setRegion] = useState<'ALL' | 'EU' | 'US'>('ALL');
  const [exportType, setExportType] = useState<ReportExportType>('driver-ranking');
  const [downloadingExportId, setDownloadingExportId] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRange>({
    from: '2026-11-10',
    to: '2026-12-10',
    label: 'Last 30 days',
  });

  const query = useReportsAnalytics(dateRange, region);
  const exportsQuery = useReportExports(canExportReports);
  const exportMutation = useQueueReportExport();

  const prevExportStatusRef = useRef<Record<string, ReportExportStatus>>({});
  const exportItems = exportsQuery.data ?? [];

  useEffect(() => {
    const prevMap = prevExportStatusRef.current;
    for (const item of exportItems) {
      const prevStatus = prevMap[item.publicId];
      if (
        (prevStatus === 'queued' || prevStatus === 'processing') &&
        item.status === 'completed'
      ) {
        addToast({
          title: `${REPORT_TYPE_LABELS[item.type]} (${item.format.toUpperCase()}) ready`,
          description: 'Your queued report export finished generating and is ready to download.',
          variant: 'success',
        });
      } else if (
        (prevStatus === 'queued' || prevStatus === 'processing') &&
        item.status === 'failed'
      ) {
        addToast({
          title: `${REPORT_TYPE_LABELS[item.type]} export failed`,
          description: item.errorMessage ?? 'Unable to generate export file.',
          variant: 'error',
        });
      }
      prevMap[item.publicId] = item.status;
    }
  }, [exportItems, addToast]);

  const buildMockCsv = () => {
    if (!query.data) return undefined;
    const headers = ['Rank', 'Driver', 'Depot', 'Score', 'On-Time %', 'Trips', 'Distance (km)'];
    const rows = query.data.driverRanking.map((d, idx) => [
      idx + 1,
      `"${d.name}"`,
      `"${d.depotName}"`,
      d.performanceScore,
      d.onTimeRate,
      d.totalTrips,
      d.totalKm,
    ]);
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  };

  const handleQueueExport = (format: 'csv' | 'pdf') => {
    exportMutation.mutate(
      { type: exportType, format, range: dateRange, region },
      {
        onSuccess: (created) => {
          addToast({
            title: `${format.toUpperCase()} Export Queued`,
            description: `${REPORT_TYPE_LABELS[created.type]} queued — a Download button will appear below once ready.`,
            variant: 'info',
          });
        },
        onError: (err) => {
          addToast({
            title: 'Export failed to queue',
            description: err instanceof Error ? err.message : 'Unable to schedule report export.',
            variant: 'error',
          });
        },
      },
    );
  };

  const handleDownloadExport = async (item: ReportExportItem) => {
    setDownloadingExportId(item.publicId);
    try {
      await reportsApi.downloadExport(item, buildMockCsv());
      addToast({
        title: 'Report Downloaded',
        description: `${REPORT_TYPE_LABELS[item.type]} (${item.format.toUpperCase()}) saved.`,
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Download failed',
        description: err instanceof Error ? err.message : 'Unable to download report file.',
        variant: 'error',
      });
    } finally {
      setDownloadingExportId(null);
    }
  };

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonKpiGrid count={4} />
        <SkeletonChart heightClass="h-72" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Reports Unavailable"
        message={
          query.error instanceof Error
            ? query.error.message
            : 'Unable to compute analytics.'
        }
        onRetry={() => query.refetch()}
      />
    );
  }

  const { kpis, utilizationSeries, costBreakdown, driverRanking } = query.data;
  const totalCost = costBreakdown.reduce((s, c) => s + c.amountUsd, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Reports &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-muted">
            Executive utilization metrics, SLA performance, operating cost breakdown, and driver scorecards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-border bg-subtle p-1">
            {(['ALL', 'EU', 'US'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegion(r)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold transition-all',
                  region === r ? 'bg-brand-600 text-white shadow-sm' : 'text-muted hover:text-ink',
                )}
              >
                {r}
              </button>
            ))}
          </div>

          <DateRangePicker value={dateRange} onChange={setDateRange} />

          {canExportReports && (
            <>
              <select
                aria-label="Report dataset to export"
                value={exportType}
                onChange={(e) => setExportType(e.target.value as ReportExportType)}
                className="haulora-input w-auto rounded-full py-1.5 text-xs font-medium"
              >
                {(Object.keys(REPORT_TYPE_LABELS) as ReportExportType[]).map((type) => (
                  <option key={type} value={type}>
                    {REPORT_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={exportMutation.isPending}
                onClick={() => handleQueueExport('csv')}
                className="haulora-btn-secondary py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                disabled={exportMutation.isPending}
                onClick={() => handleQueueExport('pdf')}
                className="haulora-btn-primary py-1.5 text-xs"
              >
                <FileDown className="h-3.5 w-3.5" />
                Export PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Fleet Utilization"
          value={formatPercent(kpis.fleetUtilizationPct)}
          trend={{ value: 4.2, label: 'target 85%' }}
          accent="brand"
          icon={<Truck className="h-5 w-5" />}
        />
        <KpiCard
          title="On-Time Delivery Rate"
          value={formatPercent(kpis.onTimeRatePct)}
          trend={{ value: 1.9, label: 'SLA 95%' }}
          accent="lime"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <KpiCard
          title="Operating Costs"
          value={formatCurrency(kpis.totalOperatingCostUsd)}
          subtitle={`Revenue: ${formatCurrency(kpis.totalRevenueUsd)}`}
          accent="amber"
          icon={<DollarSign className="h-5 w-5" />}
        />
        <KpiCard
          title="Gross Operating Margin"
          value={formatPercent(kpis.grossMarginPct)}
          trend={{ value: 2.6, label: 'net efficiency' }}
          accent="lime"
          icon={<TrendingUp className="h-5 w-5" />}
        />
      </div>

      {/* Utilization & On-Time Line Chart + Cost Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="haulora-card p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Utilization &amp; On-Time Rate Trend
              </h2>
              <p className="text-xs text-muted">Weekly fleet capacity utilization vs. delivery SLA</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-muted">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-brand-600" />
                Utilization %
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-lime-500" />
                On-Time %
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={utilizationSeries}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="period" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[70, 100]} unit="%" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(148,163,184,0.25)',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={95}
                  stroke="#84CC16"
                  strokeDasharray="4 4"
                  label={{ value: '95% SLA', position: 'insideTopRight', fill: '#65A30D', fontSize: 11 }}
                />
                <Line
                  type="monotone"
                  dataKey="utilizationPct"
                  name="Utilization %"
                  stroke="#7C3AED"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="onTimePct"
                  name="On-Time %"
                  stroke="#84CC16"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Operating Cost Breakdown */}
        <div className="haulora-card p-5 lg:col-span-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Cost Breakdown</h2>
            <p className="text-xs text-muted">Share of total fleet operating expenditure</p>
          </div>

          <div className="relative my-3 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={costBreakdown}
                  dataKey="amountUsd"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={82}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {costBreakdown.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(148,163,184,0.25)',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-bold text-ink">{formatCurrency(totalCost)}</span>
              <span className="text-[11px] text-muted">Total Cost</span>
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            {costBreakdown.map((item) => {
              const pct = totalCost > 0 ? Math.round((item.amountUsd / totalCost) * 100) : 0;
              return (
                <div key={item.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-muted">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.name}
                  </span>
                  <span className="font-semibold text-ink">
                    {formatCurrency(item.amountUsd)}{' '}
                    <span className="text-muted font-normal">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Driver Ranking Leaderboard */}
      <div className="haulora-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-brand-600" />
            <div>
              <h2 className="text-base font-semibold text-ink">Driver Performance Ranking</h2>
              <p className="text-xs text-muted">Ranked by safety telemetry score and SLA on-time delivery</p>
            </div>
          </div>
          <span className="text-xs font-medium text-muted">Top {Math.min(10, driverRanking.length)} Operators</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-muted">
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Driver</th>
                <th className="px-4 py-3">Depot</th>
                <th className="px-4 py-3">Safety Score</th>
                <th className="px-4 py-3">On-Time Rate</th>
                <th className="px-4 py-3 text-right">Trips</th>
                <th className="px-4 py-3 text-right">Distance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {driverRanking.slice(0, 10).map((driver, idx) => (
                <tr
                  key={driver.id}
                  onClick={() => navigate(`/drivers/${driver.id}`)}
                  className="cursor-pointer transition-colors hover:bg-brand-50/40 dark:hover:bg-brand-950/30"
                >
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold',
                        idx === 0
                          ? 'bg-lime-400 text-slate-950'
                          : idx === 1
                            ? 'bg-brand-600 text-white'
                            : idx === 2
                              ? 'bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-300'
                              : 'bg-subtle text-muted',
                      )}
                    >
                      {idx + 1}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-ink">{driver.name}</td>
                  <td className="px-4 py-3 text-xs text-muted">{driver.depotName}</td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={`${driver.performanceScore} / 100`}
                      variant={driver.performanceScore >= 94 ? 'success' : 'brand'}
                    />
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-ink">
                    {formatPercent(driver.onTimeRate)}
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-ink">{driver.totalTrips}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-muted">
                    {formatDistance(driver.totalKm)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Queued & Completed Report Exports */}
      {canExportReports && (
        <div className="haulora-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-brand-600" />
              <div>
                <h2 className="text-base font-semibold text-ink">Export History</h2>
                <p className="text-xs text-muted">
                  Queued CSV &amp; PDF exports refresh automatically and stay ready to download.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void exportsQuery.refetch()}
              disabled={exportsQuery.isFetching}
              className="haulora-btn-secondary py-1 text-xs"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', exportsQuery.isFetching && 'animate-spin')}
              />
              Refresh
            </button>
          </div>

          {exportItems.length === 0 ? (
            <div className="px-5 py-6 text-center text-xs text-muted">
              No report exports generated yet. Choose a report above and click{' '}
              <strong className="text-ink">Export CSV</strong> or{' '}
              <strong className="text-ink">Export PDF</strong>.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {exportItems.slice(0, 10).map((item) => {
                const isPending = item.status === 'queued' || item.status === 'processing';
                return (
                  <div
                    key={item.publicId}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-bold text-ink">
                          {REPORT_TYPE_LABELS[item.type] ?? item.type}
                        </p>
                        <StatusBadge
                          label={item.format.toUpperCase()}
                          variant="neutral"
                          dot={false}
                        />
                        {item.region && (
                          <StatusBadge label={item.region} variant="brand" dot={false} />
                        )}
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                        <Clock className="h-3 w-3" />
                        Requested {formatDateTime(item.createdAt)}
                        {item.from && item.to ? ` • ${item.from} → ${item.to}` : ''}
                      </p>
                      {item.status === 'failed' && item.errorMessage && (
                        <p className="mt-0.5 text-[11px] text-rose-600">{item.errorMessage}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      {isPending ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          {item.status === 'processing' ? 'Generating...' : 'Queued'}
                        </span>
                      ) : item.status === 'completed' ? (
                        <>
                          <StatusBadge label="Ready" variant="success" />
                          <button
                            type="button"
                            disabled={downloadingExportId === item.publicId}
                            onClick={() => void handleDownloadExport(item)}
                            className="haulora-btn-primary py-1 text-xs"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {downloadingExportId === item.publicId ? 'Downloading...' : 'Download'}
                          </button>
                        </>
                      ) : (
                        <StatusBadge label="Failed" variant="danger" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
