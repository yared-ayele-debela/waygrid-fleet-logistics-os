import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  DollarSign,
  Plus,
  Wrench,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  useCreateWorkOrder,
  useMaintenanceOverview,
  useUpdateWorkOrderStatus,
} from '@/features/maintenance/hooks';
import { useAllVehicles } from '@/features/vehicles/hooks';
import {
  EmptyState,
  ErrorState,
  KpiCard,
  SkeletonChart,
  SkeletonKpiGrid,
  StatusBadge,
} from '@/components/shared';
import { CreateWorkOrderModal } from '@/features/maintenance/CreateWorkOrderModal';
import type { WorkOrderStatus } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useUIStore } from '@/stores/useUIStore';
import { formatCurrency, formatDistance, formatShortDate } from '@/lib/format';
import { cn } from '@/lib/cn';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function MaintenancePage() {
  const canWriteMaintenance = useCan('maintenance:write');
  const addToast = useUIStore((s) => s.addToast);

  const [statusFilter, setStatusFilter] = useState<'all' | WorkOrderStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);

  const maintQuery = useMaintenanceOverview();
  const vehiclesQuery = useAllVehicles();
  const createMutation = useCreateWorkOrder();
  const statusMutation = useUpdateWorkOrderStatus();

  const orders = maintQuery.data?.orders ?? [];
  const reminders = maintQuery.data?.reminders ?? [];
  const costByVehicle = maintQuery.data?.costByVehicle ?? [];

  const filteredOrders = useMemo(
    () => (statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter)),
    [orders, statusFilter],
  );

  const now = new Date();
  const calendarYear = now.getFullYear();
  const calendarMonth = now.getMonth();
  const monthPrefix = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-`;
  const monthLabel = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6 leading offset
  const firstDayOffset = (new Date(calendarYear, calendarMonth, 1).getDay() + 6) % 7;
  const todayDay = now.getDate();

  const ordersByMonthDay = useMemo(() => {
    const map = new Map<number, typeof orders>();
    for (const order of orders) {
      if (order.scheduledDate.startsWith(monthPrefix)) {
        const day = Number(order.scheduledDate.slice(8, 10));
        map.set(day, [...(map.get(day) ?? []), order]);
      }
    }
    return map;
  }, [orders, monthPrefix]);

  if (maintQuery.isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonKpiGrid count={4} />
        <SkeletonChart heightClass="h-80" />
      </div>
    );
  }

  if (maintQuery.isError || !maintQuery.data) {
    return (
      <ErrorState
        title="Maintenance Data Unavailable"
        message={
          maintQuery.error instanceof Error
            ? maintQuery.error.message
            : 'Unable to load work orders.'
        }
        onRetry={() => maintQuery.refetch()}
      />
    );
  }

  const openCount = orders.filter((o) => o.status === 'open').length;
  const inProgressCount = orders.filter((o) => o.status === 'in_progress').length;
  const doneCount = orders.filter((o) => o.status === 'done').length;
  const totalCost = orders.reduce((s, o) => s + o.costUsd, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Maintenance &amp; Work Orders
          </h1>
          <p className="mt-1 text-sm text-muted">
            Preventive calendar scheduling, workshop work orders, odometer reminders, and repair spend.
          </p>
        </div>

        {canWriteMaintenance && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="haulora-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Create Work Order
          </button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Open Orders"
          value={openCount}
          subtitle="Awaiting bay slot"
          accent="amber"
          icon={<Clock className="h-5 w-5" />}
        />
        <KpiCard
          title="In Progress"
          value={inProgressCount}
          subtitle="Currently in workshop"
          accent="brand"
          icon={<Wrench className="h-5 w-5" />}
        />
        <KpiCard
          title="Completed"
          value={doneCount}
          subtitle="Released back to fleet"
          accent="lime"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <KpiCard
          title="Total Maint Spend"
          value={formatCurrency(totalCost)}
          subtitle="Active & recent work orders"
          accent="brand"
          icon={<DollarSign className="h-5 w-5" />}
        />
      </div>

      {/* Work Orders + Schedule Calendar */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Work Orders List */}
        <div className="haulora-card p-5 xl:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-ink">Work Orders</h2>
            <div className="inline-flex rounded-full bg-subtle p-1">
              {(
                [
                  { id: 'all', label: `All (${orders.length})` },
                  { id: 'open', label: `Open (${openCount})` },
                  { id: 'in_progress', label: `In Progress (${inProgressCount})` },
                  { id: 'done', label: `Done (${doneCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold transition-all',
                    statusFilter === tab.id
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyState
              title="No work orders in this state"
              description="Create a new maintenance order or switch filter tabs."
            />
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((wo) => (
                <div
                  key={wo.id}
                  className="rounded-2xl border border-border bg-subtle/40 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-brand-700 dark:text-brand-300">
                          {wo.code}
                        </span>
                        <span className="rounded-full bg-card border border-border px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                          {wo.vehiclePlate}
                        </span>
                        <StatusBadge status={wo.priority} />
                        <StatusBadge status={wo.status} />
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-ink">{wo.title}</h3>
                      <p className="text-xs text-muted">
                        {wo.category} • {wo.vendor} ({wo.mechanic}) • Scheduled{' '}
                        {formatShortDate(wo.scheduledDate)}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-ink">{formatCurrency(wo.costUsd)}</p>
                  </div>

                  {canWriteMaintenance && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5 text-xs">
                      <span className="text-muted truncate max-w-md">{wo.notes}</span>
                      <div className="flex items-center gap-1.5">
                        {wo.status === 'open' && (
                          <button
                            type="button"
                            onClick={() =>
                              statusMutation.mutate(
                                { id: wo.id, status: 'in_progress' },
                                {
                                  onSuccess: (updated) =>
                                    addToast({
                                      title: `${updated.code} marked ${updated.status.replace('_', ' ')}`,
                                      variant: 'success',
                                    }),
                                },
                              )
                            }
                            className="rounded-full bg-brand-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-brand-700"
                          >
                            Start Work
                          </button>
                        )}
                        {wo.status !== 'done' && (
                          <button
                            type="button"
                            onClick={() =>
                              statusMutation.mutate(
                                { id: wo.id, status: 'done' },
                                {
                                  onSuccess: (updated) =>
                                    addToast({
                                      title: `${updated.code} marked ${updated.status.replace('_', ' ')}`,
                                      variant: 'success',
                                    }),
                                },
                              )
                            }
                            className="rounded-full bg-lime-400 px-3 py-1 text-[11px] font-semibold text-slate-950 hover:bg-lime-500"
                          >
                            Mark Done
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Schedule Calendar (Dynamic Current Month) */}
        <div className="haulora-card p-5 xl:col-span-5 flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-brand-600" />
              <div>
                <h2 className="text-base font-semibold text-ink">Service Calendar</h2>
                <p className="text-xs text-muted">{monthLabel} workshop bay slots</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-muted mb-2">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 flex-1">
            {Array.from({ length: firstDayOffset }).map((_, i) => (
              <div key={`offset-${i}`} />
            ))}
            {monthDays.map((day) => {
              const dayOrders = ordersByMonthDay.get(day) ?? [];
              const isToday = day === todayDay;
              return (
                <div
                  key={day}
                  className={cn(
                    'min-h-[56px] rounded-xl border p-1.5 text-left transition-colors',
                    isToday
                      ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/40'
                      : 'border-border bg-subtle/40',
                  )}
                >
                  <span
                    className={cn(
                      'text-[11px] font-bold',
                      isToday ? 'text-brand-700 dark:text-brand-300' : 'text-ink',
                    )}
                  >
                    {day}
                  </span>
                  <div className="mt-1 space-y-0.5">
                    {dayOrders.map((wo) => (
                      <div
                        key={wo.id}
                        title={`${wo.code}: ${wo.title} (${wo.vehiclePlate})`}
                        className={cn(
                          'truncate rounded px-1 py-0.5 text-[9px] font-bold',
                          wo.status === 'done'
                            ? 'bg-lime-200 text-lime-950'
                            : wo.status === 'in_progress'
                              ? 'bg-brand-600 text-white'
                              : 'bg-amber-200 text-amber-950',
                        )}
                      >
                        {wo.vehiclePlate}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Service Reminders + Cost per Vehicle Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="haulora-card p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h2 className="text-base font-semibold text-ink">
                Service Reminders (km &amp; Date)
              </h2>
            </div>
            <span className="text-xs text-muted">{reminders.length} tracked units</span>
          </div>

          <div className="divide-y divide-border max-h-72 overflow-y-auto scrollbar-thin pr-1">
            {reminders.map((rem) => {
              const deltaKm = rem.dueKm - rem.currentKm;
              return (
                <div
                  key={rem.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      <span className="font-mono text-brand-700 dark:text-brand-300">
                        {rem.vehiclePlate}
                      </span>{' '}
                      • {rem.serviceType}
                    </p>
                    <p className="text-[11px] text-muted">
                      Due {formatShortDate(rem.dueDate)} •{' '}
                      {deltaKm < 0
                        ? `${formatDistance(Math.abs(deltaKm))} overdue`
                        : `${formatDistance(deltaKm)} remaining`}
                    </p>
                  </div>
                  <StatusBadge status={rem.severity} />
                </div>
              );
            })}
          </div>
        </div>

        <div className="haulora-card p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-ink">Maintenance Cost per Vehicle</h2>
          <p className="mb-4 text-xs text-muted">Cumulative workshop spend (USD)</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costByVehicle}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
                <XAxis dataKey="plate" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v)}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(148,163,184,0.25)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="costUsd" name="Cost (USD)" fill="#7C3AED" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <CreateWorkOrderModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        vehicles={vehiclesQuery.data ?? []}
        submitting={createMutation.isPending}
        onSubmit={(values) =>
          createMutation.mutate(values, {
            onSuccess: (created) => {
              setCreateOpen(false);
              addToast({
                title: `Work Order ${created.code} scheduled`,
                description: `${created.title} for ${created.vehiclePlate}.`,
                variant: 'success',
              });
            },
          })
        }
      />
    </div>
  );
}
