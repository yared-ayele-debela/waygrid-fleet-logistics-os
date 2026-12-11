import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  Edit3,
  Plus,
  Repeat,
  Search,
  Trash2,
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
  useCreateMaintenanceSchedule,
  useCreateWorkOrder,
  useDeleteMaintenanceSchedule,
  useMaintenanceCalendar,
  useMaintenanceOverview,
  useMaintenanceSchedules,
  useUpdateMaintenanceSchedule,
  useUpdateWorkOrderStatus,
} from '@/features/maintenance/hooks';
import { useAllVehicles } from '@/features/vehicles/hooks';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  KpiCard,
  SkeletonChart,
  SkeletonKpiGrid,
  StatusBadge,
} from '@/components/shared';
import { CreateWorkOrderModal } from '@/features/maintenance/CreateWorkOrderModal';
import { MaintenanceScheduleModal } from '@/features/maintenance/MaintenanceScheduleModal';
import type { MaintenanceScheduleInput } from '@/api/maintenance';
import type {
  MaintenanceCalendarEvent,
  MaintenanceSchedule,
  WorkOrderStatus,
} from '@/types';
import { useCan } from '@/hooks/useCan';
import { useUIStore } from '@/stores/useUIStore';
import { formatCurrency, formatDistance, formatShortDate } from '@/lib/format';
import { cn } from '@/lib/cn';

const WEEKDAYS = [
  { short: 'Mon', narrow: 'M' },
  { short: 'Tue', narrow: 'T' },
  { short: 'Wed', narrow: 'W' },
  { short: 'Thu', narrow: 'T' },
  { short: 'Fri', narrow: 'F' },
  { short: 'Sat', narrow: 'S' },
  { short: 'Sun', narrow: 'S' },
];

function getCalendarEventStyle(evt: MaintenanceCalendarEvent): {
  pillClass: string;
  dotClass: string;
} {
  if (evt.source === 'schedule') {
    return {
      pillClass: 'bg-sky-100 text-sky-900 border border-sky-200 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-800',
      dotClass: 'bg-sky-500',
    };
  }
  if (evt.status === 'done') {
    return {
      pillClass: 'bg-lime-200 text-lime-950 dark:bg-lime-900/70 dark:text-lime-100',
      dotClass: 'bg-lime-500',
    };
  }
  if (evt.status === 'in_progress') {
    return {
      pillClass: 'bg-brand-600 text-white',
      dotClass: 'bg-brand-600',
    };
  }
  return {
    pillClass: 'bg-amber-200 text-amber-950 dark:bg-amber-900/70 dark:text-amber-100',
    dotClass: 'bg-amber-500',
  };
}

export function MaintenancePage() {
  const canWriteMaintenance = useCan('maintenance:write');
  const addToast = useUIStore((s) => s.addToast);

  const [statusFilter, setStatusFilter] = useState<'all' | WorkOrderStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);

  // Recurring Maintenance Schedules UI state
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<MaintenanceSchedule | null>(null);
  const [deletingSchedule, setDeletingSchedule] = useState<MaintenanceSchedule | null>(null);
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [scheduleSeverity, setScheduleSeverity] = useState<'all' | 'overdue' | 'due_soon' | 'ok'>('all');

  // Dynamic calendar month state
  const today = useMemo(() => new Date(), []);
  const [calendarCursor, setCalendarCursor] = useState(() => ({
    year: today.getFullYear(),
    month: today.getMonth(),
  }));
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const calendarYear = calendarCursor.year;
  const calendarMonth = calendarCursor.month;
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const monthPrefix = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}`;
  const monthStartIso = `${monthPrefix}-01`;
  const monthEndIso = `${monthPrefix}-${String(daysInMonth).padStart(2, '0')}`;
  const monthLabel = new Date(calendarYear, calendarMonth, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const monthDays = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth],
  );
  // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6 leading offset
  const firstDayOffset = (new Date(calendarYear, calendarMonth, 1).getDay() + 6) % 7;
  const isCurrentMonth =
    calendarYear === today.getFullYear() && calendarMonth === today.getMonth();
  const todayDay = today.getDate();

  const maintQuery = useMaintenanceOverview();
  const schedulesQuery = useMaintenanceSchedules();
  const calendarQuery = useMaintenanceCalendar(monthStartIso, monthEndIso);
  const vehiclesQuery = useAllVehicles();

  const createMutation = useCreateWorkOrder();
  const statusMutation = useUpdateWorkOrderStatus();
  const createScheduleMutation = useCreateMaintenanceSchedule();
  const updateScheduleMutation = useUpdateMaintenanceSchedule();
  const deleteScheduleMutation = useDeleteMaintenanceSchedule();

  const orders = maintQuery.data?.orders ?? [];
  const reminders = maintQuery.data?.reminders ?? [];
  const costByVehicle = maintQuery.data?.costByVehicle ?? [];
  const schedules = schedulesQuery.data ?? [];
  const calendarEvents = calendarQuery.data ?? [];

  const filteredOrders = useMemo(
    () => (statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter)),
    [orders, statusFilter],
  );

  const filteredSchedules = useMemo(() => {
    const q = scheduleSearch.trim().toLowerCase();
    return schedules.filter((s) => {
      if (scheduleSeverity !== 'all' && s.severity !== scheduleSeverity) return false;
      if (!q) return true;
      return (
        s.vehiclePlate.toLowerCase().includes(q) ||
        s.type.toLowerCase().includes(q)
      );
    });
  }, [schedules, scheduleSearch, scheduleSeverity]);

  const eventsByMonthDay = useMemo(() => {
    const map = new Map<number, MaintenanceCalendarEvent[]>();
    for (const evt of calendarEvents) {
      if (evt.date.startsWith(`${monthPrefix}-`)) {
        const day = Number(evt.date.slice(8, 10));
        if (day >= 1 && day <= daysInMonth) {
          map.set(day, [...(map.get(day) ?? []), evt]);
        }
      }
    }
    return map;
  }, [calendarEvents, monthPrefix, daysInMonth]);

  const selectedDayEvents = useMemo(() => {
    if (selectedDay === null) return calendarEvents;
    return eventsByMonthDay.get(selectedDay) ?? [];
  }, [selectedDay, eventsByMonthDay, calendarEvents]);

  const navigateMonth = (delta: number) => {
    setSelectedDay(null);
    setCalendarCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const jumpToToday = () => {
    setCalendarCursor({ year: today.getFullYear(), month: today.getMonth() });
    setSelectedDay(today.getDate());
  };

  const handleSaveSchedule = (values: MaintenanceScheduleInput) => {
    if (editingSchedule) {
      updateScheduleMutation.mutate(
        { id: editingSchedule.id, input: values },
        {
          onSuccess: (updated) => {
            setScheduleModalOpen(false);
            setEditingSchedule(null);
            addToast({
              title: 'Maintenance schedule updated',
              description: `${updated.vehiclePlate} • ${updated.type} saved.`,
              variant: 'success',
            });
          },
          onError: (err) => {
            addToast({
              title: 'Unable to update schedule',
              description: err instanceof Error ? err.message : 'Check schedule values and retry.',
              variant: 'error',
            });
          },
        },
      );
      return;
    }

    createScheduleMutation.mutate(values, {
      onSuccess: (created) => {
        setScheduleModalOpen(false);
        addToast({
          title: 'Maintenance schedule added',
          description: `${created.vehiclePlate} • ${created.type} every ${created.intervalKm.toLocaleString()} km / ${created.intervalDays}d.`,
          variant: 'success',
        });
      },
      onError: (err) => {
        addToast({
          title: 'Unable to create schedule',
          description: err instanceof Error ? err.message : 'Check schedule values and retry.',
          variant: 'error',
        });
      },
    });
  };

  const handleDeleteSchedule = () => {
    if (!deletingSchedule) return;
    const label = `${deletingSchedule.vehiclePlate} • ${deletingSchedule.type}`;
    deleteScheduleMutation.mutate(deletingSchedule.id, {
      onSuccess: () => {
        setDeletingSchedule(null);
        addToast({
          title: 'Schedule deleted',
          description: `${label} removed from preventive schedule.`,
          variant: 'info',
        });
      },
      onError: (err) => {
        addToast({
          title: 'Delete failed',
          description: err instanceof Error ? err.message : 'Unable to remove schedule.',
          variant: 'error',
        });
      },
    });
  };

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
            Preventive calendar scheduling, recurring PM intervals, workshop work orders, and repair spend.
          </p>
        </div>

        {canWriteMaintenance && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingSchedule(null);
                createScheduleMutation.reset();
                updateScheduleMutation.reset();
                setScheduleModalOpen(true);
              }}
              className="haulora-btn-secondary"
            >
              <CalendarPlus className="h-4 w-4 text-brand-600" />
              Add PM Schedule
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="haulora-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Create Work Order
            </button>
          </div>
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

      {/* Work Orders + Combined Responsive Service Calendar */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Work Orders List */}
        <div className="haulora-card p-5 xl:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-ink">Work Orders</h2>
            <div className="scrollbar-thin inline-flex max-w-full overflow-x-auto rounded-full bg-subtle p-1">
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
                    'whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-all',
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
            <div className="space-y-3 max-h-[560px] overflow-y-auto scrollbar-thin pr-1">
              {filteredOrders.map((wo) => (
                <div
                  key={wo.id}
                  className="rounded-2xl border border-border bg-subtle/40 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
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

        {/* Combined Service Calendar (Work Orders + Recurring PM Schedules from /maintenance/calendar) */}
        <div className="haulora-card p-4 sm:p-5 xl:col-span-6 flex flex-col gap-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarDays className="h-5 w-5 shrink-0 text-brand-600" />
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-ink">Service Calendar</h2>
                <p className="text-xs text-muted truncate">
                  {monthLabel} • {calendarEvents.length} scheduled event{calendarEvents.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => navigateMonth(-1)}
                aria-label="Previous month"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-subtle/60 text-ink transition-colors hover:border-brand-400 hover:text-brand-600"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={jumpToToday}
                className="rounded-full border border-border bg-subtle/60 px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-brand-400 hover:text-brand-600"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => navigateMonth(1)}
                aria-label="Next month"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-subtle/60 text-ink transition-colors hover:border-brand-400 hover:text-brand-600"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-medium text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              Open WO
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-brand-600" />
              In Progress
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-lime-500" />
              Done
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" />
              PM Schedule
            </span>
          </div>

          {/* Responsive 7-Column Calendar Grid */}
          <div className="min-w-0">
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[11px] font-semibold text-muted mb-1.5">
              {WEEKDAYS.map((w) => (
                <div key={w.short} className="min-w-0 py-0.5">
                  <span className="hidden sm:inline">{w.short}</span>
                  <span className="sm:hidden">{w.narrow}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {Array.from({ length: firstDayOffset }).map((_, i) => (
                <div
                  key={`offset-${i}`}
                  aria-hidden="true"
                  className="min-h-[48px] sm:min-h-[68px] rounded-xl bg-subtle/20"
                />
              ))}

              {monthDays.map((day) => {
                const dayEvents = eventsByMonthDay.get(day) ?? [];
                const isToday = isCurrentMonth && day === todayDay;
                const isSelected = selectedDay === day;
                const overflowCount = Math.max(0, dayEvents.length - 2);

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(isSelected ? null : day)}
                    aria-pressed={isSelected}
                    aria-label={`${monthLabel} ${day}, ${dayEvents.length} maintenance event${dayEvents.length === 1 ? '' : 's'}`}
                    className={cn(
                      'min-w-0 min-h-[48px] sm:min-h-[68px] flex flex-col justify-between rounded-xl border p-1 sm:p-1.5 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                      isSelected
                        ? 'border-brand-600 ring-2 ring-brand-500/40 bg-brand-50/80 dark:bg-brand-950/50'
                        : isToday
                          ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/30'
                          : 'border-border bg-subtle/40 hover:border-brand-400',
                    )}
                  >
                    <div className="flex items-center justify-between gap-0.5 w-full">
                      <span
                        className={cn(
                          'text-[11px] font-bold leading-none',
                          isToday || isSelected
                            ? 'text-brand-700 dark:text-brand-300'
                            : 'text-ink',
                        )}
                      >
                        {day}
                      </span>
                      {dayEvents.length > 0 && (
                        <span className="sm:hidden text-[9px] font-bold text-muted leading-none">
                          {dayEvents.length}
                        </span>
                      )}
                    </div>

                    {/* Mobile compact dot indicators (never clips horizontally) */}
                    {dayEvents.length > 0 && (
                      <div className="mt-1 flex sm:hidden flex-wrap items-center gap-0.5">
                        {dayEvents.slice(0, 4).map((evt) => (
                          <span
                            key={`${evt.source}-${evt.id}`}
                            className={cn('h-1.5 w-1.5 rounded-full', getCalendarEventStyle(evt).dotClass)}
                          />
                        ))}
                      </div>
                    )}

                    {/* Tablet/Desktop concise pills */}
                    {dayEvents.length > 0 && (
                      <div className="mt-1 hidden sm:flex flex-col gap-0.5 w-full min-w-0">
                        {dayEvents.slice(0, 2).map((evt) => (
                          <span
                            key={`${evt.source}-${evt.id}`}
                            title={`${evt.vehiclePlate} — ${evt.title} (${evt.source === 'schedule' ? 'Recurring PM Schedule' : evt.code ?? 'Work Order'})`}
                            className={cn(
                              'block w-full truncate rounded px-1 py-0.5 text-[9px] font-bold leading-tight',
                              getCalendarEventStyle(evt).pillClass,
                            )}
                          >
                            {evt.vehiclePlate}
                          </span>
                        ))}
                        {overflowCount > 0 && (
                          <span className="text-[9px] font-semibold text-muted px-0.5 leading-tight">
                            +{overflowCount} more
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day / Month Agenda Details Panel */}
          <div className="rounded-2xl border border-border bg-subtle/40 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-ink">
                {selectedDay !== null
                  ? `${monthLabel.split(' ')[0]} ${selectedDay}, ${calendarYear} (${selectedDayEvents.length})`
                  : `${monthLabel} Agenda (${calendarEvents.length})`}
              </p>
              {selectedDay !== null && (
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="text-[11px] font-semibold text-brand-600 hover:underline"
                >
                  Show all month
                </button>
              )}
            </div>

            {calendarQuery.isLoading ? (
              <p className="text-xs text-muted">Loading calendar events...</p>
            ) : selectedDayEvents.length === 0 ? (
              <p className="text-xs text-muted">
                {selectedDay !== null
                  ? 'No work orders or recurring PM schedules due on this date.'
                  : `No maintenance events scheduled in ${monthLabel}.`}
              </p>
            ) : (
              <ul className="divide-y divide-border/70 max-h-44 overflow-y-auto scrollbar-thin pr-1">
                {selectedDayEvents.map((evt) => {
                  const style = getCalendarEventStyle(evt);
                  return (
                    <li
                      key={`${evt.source}-${evt.id}-${evt.date}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={cn('h-2 w-2 shrink-0 rounded-full', style.dotClass)} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">
                            <span className="font-mono text-brand-700 dark:text-brand-300">
                              {evt.vehiclePlate}
                            </span>{' '}
                            • {evt.title}
                          </p>
                          <p className="text-[11px] text-muted">
                            {formatShortDate(evt.date)} •{' '}
                            {evt.source === 'schedule'
                              ? 'Recurring PM Schedule'
                              : evt.code ?? 'Work Order'}
                          </p>
                        </div>
                      </div>
                      <StatusBadge
                        label={evt.source === 'schedule' ? 'PM Due' : evt.status.replace('_', ' ')}
                        variant={
                          evt.source === 'schedule'
                            ? 'brand'
                            : evt.status === 'done'
                              ? 'success'
                              : evt.status === 'in_progress'
                                ? 'brand'
                                : 'warning'
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Recurring Maintenance Schedules (CRUD) */}
      <div className="haulora-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <Repeat className="h-5 w-5 text-brand-600" />
            <div>
              <h2 className="text-base font-semibold text-ink">
                Recurring Maintenance Schedules ({schedules.length})
              </h2>
              <p className="text-xs text-muted">
                Preventive service intervals tracked by odometer kilometers and calendar days.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={scheduleSearch}
                onChange={(e) => setScheduleSearch(e.target.value)}
                placeholder="Search plate or service..."
                aria-label="Search maintenance schedules"
                className="haulora-input rounded-full pl-8 py-1.5 text-xs w-48"
              />
            </div>

            <div className="inline-flex rounded-full bg-subtle p-0.5 text-[11px]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'overdue', label: 'Overdue' },
                  { id: 'due_soon', label: 'Due Soon' },
                  { id: 'ok', label: 'OK' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScheduleSeverity(opt.id)}
                  className={cn(
                    'rounded-full px-2.5 py-1 font-semibold transition-all',
                    scheduleSeverity === opt.id
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'text-muted hover:text-ink',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {canWriteMaintenance && (
              <button
                type="button"
                onClick={() => {
                  setEditingSchedule(null);
                  createScheduleMutation.reset();
                  updateScheduleMutation.reset();
                  setScheduleModalOpen(true);
                }}
                className="haulora-btn-primary py-1.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Schedule
              </button>
            )}
          </div>
        </div>

        {schedulesQuery.isLoading ? (
          <div className="p-5 text-xs text-muted">Loading recurring maintenance schedules...</div>
        ) : filteredSchedules.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No recurring schedules found"
              description="Add a preventive maintenance interval (km/days) to automatically track upcoming services."
              action={
                canWriteMaintenance ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSchedule(null);
                      setScheduleModalOpen(true);
                    }}
                    className="haulora-btn-primary"
                  >
                    <CalendarPlus className="h-4 w-4" />
                    Add PM Schedule
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-muted">
                  <th className="px-4 py-3">Vehicle</th>
                  <th className="px-4 py-3">Service Type</th>
                  <th className="px-4 py-3">Interval</th>
                  <th className="px-4 py-3">Last Done</th>
                  <th className="px-4 py-3">Next Due</th>
                  <th className="px-4 py-3">Status</th>
                  {canWriteMaintenance && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredSchedules.map((sched) => {
                  const deltaKm = sched.remainingKm ?? sched.nextDueKm - sched.vehicleOdometerKm;
                  return (
                    <tr key={sched.id} className="hover:bg-subtle/40 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-ink">{sched.vehiclePlate}</p>
                        <p className="text-[11px] text-muted">
                          Odo: {formatDistance(sched.vehicleOdometerKm)}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-ink">{sched.type}</td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        Every <span className="font-semibold text-ink">{formatDistance(sched.intervalKm)}</span>{' '}
                        / <span className="font-semibold text-ink">{sched.intervalDays}d</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        <p>{sched.lastDoneAt ? formatShortDate(sched.lastDoneAt) : '—'}</p>
                        <p className="text-[11px]">{formatDistance(sched.lastDoneOdometerKm)}</p>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <p className="font-semibold text-ink">
                          {sched.nextDueAt ? formatShortDate(sched.nextDueAt) : '—'} •{' '}
                          {formatDistance(sched.nextDueKm)}
                        </p>
                        <p
                          className={cn(
                            'text-[11px]',
                            deltaKm <= 0
                              ? 'font-semibold text-rose-600'
                              : deltaKm <= 3000
                                ? 'font-semibold text-amber-600'
                                : 'text-muted',
                          )}
                        >
                          {deltaKm < 0
                            ? `${formatDistance(Math.abs(deltaKm))} overdue`
                            : `${formatDistance(deltaKm)} remaining`}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={sched.severity} />
                      </td>
                      {canWriteMaintenance && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSchedule(sched);
                                createScheduleMutation.reset();
                                updateScheduleMutation.reset();
                                setScheduleModalOpen(true);
                              }}
                              aria-label={`Edit ${sched.type} for ${sched.vehiclePlate}`}
                              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-950/60"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingSchedule(sched)}
                              aria-label={`Delete ${sched.type} for ${sched.vehiclePlate}`}
                              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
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
            <span className="text-xs text-muted">{reminders.length} due / overdue</span>
          </div>

          {reminders.length === 0 ? (
            <EmptyState
              title="All vehicles up to date"
              description="No vehicles are currently within 3,000 km or 14 days of scheduled service."
            />
          ) : (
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
          )}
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

      {/* Create Work Order Modal */}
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

      {/* Create / Edit Maintenance Schedule Modal */}
      <MaintenanceScheduleModal
        open={scheduleModalOpen}
        onClose={() => {
          setScheduleModalOpen(false);
          setEditingSchedule(null);
          createScheduleMutation.reset();
          updateScheduleMutation.reset();
        }}
        schedule={editingSchedule}
        vehicles={vehiclesQuery.data ?? []}
        submitting={createScheduleMutation.isPending || updateScheduleMutation.isPending}
        serverError={editingSchedule ? updateScheduleMutation.error : createScheduleMutation.error}
        onSubmit={handleSaveSchedule}
      />

      {/* Delete Maintenance Schedule Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingSchedule)}
        onClose={() => setDeletingSchedule(null)}
        onConfirm={handleDeleteSchedule}
        loading={deleteScheduleMutation.isPending}
        title={`Delete ${deletingSchedule?.type ?? 'Schedule'}?`}
        description={`This removes the recurring preventive schedule for ${deletingSchedule?.vehiclePlate ?? 'this vehicle'} from calendar and reminder tracking.`}
        confirmLabel="Delete Schedule"
      />
    </div>
  );
}
