import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDashboardSummary, useResolveAlert } from '@/features/dashboard/hooks';
import {
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  Check,
  CheckCircle2,
  DollarSign,
  Fuel,
  Package,
  Radio,
  Route,
  Truck,
  Weight,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DateRangePicker,
  EmptyState,
  ErrorState,
  KpiCard,
  MapView,
  SkeletonChart,
  SkeletonKpiGrid,
  StatusBadge,
} from '@/components/shared';
import type { ActivityEvent, DateRange } from '@/types';
import { useUIStore } from '@/stores/useUIStore';
import { formatCurrency, formatPercent, formatWeight } from '@/lib/format';
import { cn } from '@/lib/cn';

type RegionFilter = 'ALL' | 'EU' | 'US';

const ACTIVITY_ICONS: Record<ActivityEvent['type'], typeof Truck> = {
  shipment: Package,
  dispatch: Route,
  maintenance: Wrench,
  fuel: Fuel,
  driver: CheckCircle2,
};

export function DashboardPage() {
  const navigate = useNavigate();
  const addToast = useUIStore((s) => s.addToast);
  const [region, setRegion] = useState<RegionFilter>('ALL');
  const [dateRange, setDateRange] = useState<DateRange>({
    from: '2026-11-10',
    to: '2026-12-10',
    label: 'Last 30 days',
  });

  const { data, isLoading, isError, error, refetch } = useDashboardSummary(
    region,
    dateRange.from,
    dateRange.to,
  );
  const resolveAlertMutation = useResolveAlert();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-56 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" />
            <div className="h-4 w-80 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-700" />
          </div>
        </div>
        <SkeletonKpiGrid count={6} />
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <SkeletonChart heightClass="h-80" />
          </div>
          <SkeletonChart heightClass="h-80" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Dashboard Telemetry Unavailable"
        message={error instanceof Error ? error.message : 'Unable to load dashboard metrics.'}
        onRetry={() => refetch()}
      />
    );
  }

  const totalShipments = data.deliveryStatus.reduce((s, d) => s + d.value, 0);

  const mapMarkers = data.liveVehicles.map((v) => ({
    id: v.id,
    lat: v.telemetry.lat,
    lng: v.telemetry.lng,
    label: `${v.plate} • ${v.make} ${v.model}`,
    sublabel: v.driverName ? `Driver: ${v.driverName}` : v.depotName,
    status: v.status,
    speedKmh: v.telemetry.speedKmh,
  }));

  const mapGeofences = data.geofences.map((g) => ({
    id: g.id,
    name: g.name,
    lat: g.lat,
    lng: g.lng,
    radiusMeters: g.radiusMeters,
    color: g.color,
  }));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Operations Dashboard</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-100 px-2.5 py-0.5 text-xs font-semibold text-lime-800 dark:bg-lime-950/70 dark:text-lime-300">
              <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
              Live Telemetry
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Real-time fleet health, European &amp; US corridor execution, and operational alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Filter by region"
            className="inline-flex rounded-full border border-border bg-subtle p-1"
          >
            {(
              [
                { id: 'ALL', label: 'All Regions' },
                { id: 'EU', label: 'Europe' },
                { id: 'US', label: 'United States' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRegion(opt.id)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold transition-all',
                  region === opt.id
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-muted hover:text-ink',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <DateRangePicker value={dateRange} onChange={setDateRange} />
        </div>
      </div>

      {/* 6 KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard
          title="Active Trucks"
          value={`${data.kpis.activeTrucks}/${data.kpis.totalTrucks}`}
          trend={{ value: data.kpis.activeTrucksTrend, label: 'vs last wk' }}
          accent="brand"
          icon={<Truck className="h-5 w-5" />}
          onClick={() => navigate('/fleet')}
        />
        <KpiCard
          title="On-Time Delivery"
          value={formatPercent(data.kpis.onTimeDeliveryPct)}
          trend={{ value: data.kpis.onTimeTrend, label: 'SLA 95%' }}
          accent="lime"
          icon={<CheckCircle2 className="h-5 w-5" />}
          onClick={() => navigate('/transportations')}
        />
        <KpiCard
          title="Total Weight"
          value={formatWeight(data.kpis.totalWeightKg)}
          trend={{ value: data.kpis.weightTrend, label: 'payload' }}
          accent="brand"
          icon={<Weight className="h-5 w-5" />}
          onClick={() => navigate('/load-planning')}
        />
        <KpiCard
          title="Open Alerts"
          value={data.kpis.openAlerts}
          trend={{ value: data.kpis.alertsTrend, label: 'critical', positiveIsGood: false }}
          accent="rose"
          icon={<AlertTriangle className="h-5 w-5" />}
          onClick={() => navigate('/maintenance')}
        />
        <KpiCard
          title="Fuel Cost"
          value={formatCurrency(data.kpis.fuelCostUsd)}
          trend={{ value: data.kpis.fuelTrend, label: 'efficiency', positiveIsGood: false }}
          accent="amber"
          icon={<Fuel className="h-5 w-5" />}
          onClick={() => navigate('/fuel')}
        />
        <KpiCard
          title="Gross Revenue"
          value={formatCurrency(data.kpis.revenueUsd)}
          trend={{ value: data.kpis.revenueTrend, label: '30d freight' }}
          accent="lime"
          icon={<DollarSign className="h-5 w-5" />}
          onClick={() => navigate('/reports')}
        />
      </section>

      {/* Live Fleet Map + Delivery Status Donut */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="haulora-card p-5 xl:col-span-2 flex flex-col">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">Live Fleet Map</h2>
              <p className="text-xs text-muted">
                {data.liveVehicles.length} GPS-connected units across active corridors — click any marker to inspect.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/tracking')}
              className="haulora-btn-secondary py-1.5 text-xs"
            >
              Full Tracking View
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <MapView
            markers={mapMarkers}
            geofences={mapGeofences}
            heightClass="h-[340px]"
            onMarkerClick={(id) => navigate(`/fleet/${id}`)}
          />
        </div>

        {/* Delivery Status Donut */}
        <div className="haulora-card p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Delivery Status</h2>
            <p className="text-xs text-muted">Distribution across {totalShipments} active &amp; recent shipments</p>
          </div>

          <div className="relative my-3 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.deliveryStatus}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={88}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {data.deliveryStatus.map((entry) => (
                    <Cell key={entry.status} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(148,163,184,0.25)',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-ink">{totalShipments}</span>
              <span className="text-[11px] font-medium text-muted">Shipments</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border">
            {data.deliveryStatus.map((item) => (
              <div key={item.status} className="flex items-center justify-between rounded-xl bg-subtle/60 px-2.5 py-1.5 text-xs">
                <span className="flex items-center gap-1.5 text-muted truncate">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.name}
                </span>
                <span className="font-bold text-ink">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Weekly Shipments Bar Chart + Recent Activity + Top Alerts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Weekly Shipments Bar Chart */}
        <div className="haulora-card p-5 lg:col-span-5 flex flex-col">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">Weekly Shipments</h2>
              <p className="text-xs text-muted">Delivered vs. In Transit vs. Delayed</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-muted">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-lime-500" />
                Delivered
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-brand-600" />
                Transit
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Delayed
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyShipments} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12 }} axisLine={false} tickLine={false} width={30} />
                <Tooltip
                  cursor={{ fill: 'rgba(124, 58, 237, 0.06)' }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(148,163,184,0.25)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="delivered" name="Delivered" fill="#84CC16" radius={[6, 6, 0, 0]} />
                <Bar dataKey="inTransit" name="In Transit" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                <Bar dataKey="delayed" name="Delayed" fill="#EF4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="haulora-card p-5 lg:col-span-3 flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-ink">Recent Activity</h2>
            <span className="text-xs font-medium text-muted">Live feed</span>
          </div>

          {data.recentActivity.length === 0 ? (
            <EmptyState title="No recent events" description="Operational logs will appear here." />
          ) : (
            <ul className="space-y-3.5">
              {data.recentActivity.map((event) => {
                const Icon = ACTIVITY_ICONS[event.type];
                return (
                  <li key={event.id} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 text-xs leading-relaxed">
                      <p className="text-ink">
                        <span className="font-semibold">{event.actor}</span>{' '}
                        <span className="text-muted">{event.action}</span>{' '}
                        <span className="font-semibold text-brand-700 dark:text-brand-300">
                          {event.target}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">{event.timestamp}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Top Alerts List */}
        <div className="haulora-card p-5 lg:col-span-4 flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BellRing className="h-4 w-4 text-rose-500" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">Top Alerts</h2>
            </div>
            <StatusBadge
              label={`${data.kpis.openAlerts} Open`}
              variant={data.kpis.openAlerts > 0 ? 'danger' : 'success'}
            />
          </div>

          {data.topAlerts.length === 0 ? (
            <EmptyState
              title="All clear"
              description="No active fleet or compliance alerts."
            />
          ) : (
            <ul className="space-y-2.5">
              {data.topAlerts.slice(0, 5).map((alert) => (
                <li
                  key={alert.id}
                  className="flex items-start gap-2 rounded-xl border border-border bg-subtle/40 p-3 transition-all hover:border-brand-300 hover:bg-subtle"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (alert.category === 'document' && alert.entityId.startsWith('drv-')) {
                        navigate(`/drivers/${alert.entityId}`);
                      } else if (alert.entityId.startsWith('veh-')) {
                        navigate(`/fleet/${alert.entityId}`);
                      } else if (alert.entityId.startsWith('shp-')) {
                        navigate(`/transportations/${alert.entityId}`);
                      } else if (alert.category === 'maintenance') {
                        navigate('/maintenance');
                      } else if (alert.category === 'fuel') {
                        navigate('/fuel');
                      }
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-ink">{alert.title}</p>
                      <StatusBadge status={alert.severity} />
                    </div>
                    <p className="mt-1 text-xs text-muted line-clamp-2">{alert.description}</p>
                  </button>

                  <button
                    type="button"
                    disabled={resolveAlertMutation.isPending}
                    onClick={() =>
                      resolveAlertMutation.mutate(alert.id, {
                        onSuccess: () =>
                          addToast({
                            title: 'Alert resolved',
                            description: `${alert.title} dismissed across all sessions.`,
                            variant: 'success',
                          }),
                      })
                    }
                    title="Resolve & dismiss alert"
                    aria-label={`Resolve ${alert.title}`}
                    className="mt-0.5 shrink-0 inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2 py-1 text-[11px] font-semibold text-muted transition-colors hover:border-lime-500 hover:bg-lime-50 hover:text-lime-700 dark:hover:bg-lime-950/50 dark:hover:text-lime-300 disabled:opacity-50"
                  >
                    <Check className="h-3 w-3" />
                    Resolve
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
