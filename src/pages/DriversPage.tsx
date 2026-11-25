import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Edit3,
  LayoutGrid,
  Plus,
  Search,
  ShieldCheck,
  Table2,
  Truck,
  Users,
} from 'lucide-react';
import type { DriverInput } from '@/api/drivers';
import {
  useCreateDriver,
  useDrivers,
  useUpdateDriver,
} from '@/features/drivers/hooks';
import { useAllVehicles, useDepots } from '@/features/vehicles/hooks';
import {
  DataTable,
  EmptyState,
  ErrorState,
  KpiCard,
  SkeletonCard,
  StatusBadge,
  type ColumnDef,
  type TableFilterConfig,
} from '@/components/shared';
import { DriverFormDrawer } from '@/features/drivers/DriverFormDrawer';
import type { Driver } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useUIStore } from '@/stores/useUIStore';
import { daysUntil, formatDistance, formatPercent, formatShortDate } from '@/lib/format';
import { cn } from '@/lib/cn';

function getLicenseMeta(expiryIso: string): {
  label: string;
  variant: 'danger' | 'warning' | 'success';
} {
  const days = daysUntil(expiryIso);
  if (days < 0) return { label: `Expired ${Math.abs(days)}d ago`, variant: 'danger' };
  if (days <= 30) return { label: `Expires in ${days}d`, variant: 'warning' };
  return { label: `Valid • ${formatShortDate(expiryIso)}`, variant: 'success' };
}

export function DriversPage() {
  const navigate = useNavigate();
  const canWriteDrivers = useCan('drivers:write');
  const addToast = useUIStore((s) => s.addToast);

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [cardSearch, setCardSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);

  const driversQuery = useDrivers();
  const depotsQuery = useDepots();
  const vehiclesQuery = useAllVehicles();
  const createDriverMutation = useCreateDriver();
  const updateDriverMutation = useUpdateDriver();

  const handleSaveDriver = (values: DriverInput) => {
    if (editingDriver) {
      updateDriverMutation.mutate(
        { id: editingDriver.id, input: values },
        {
          onSuccess: (saved) => {
            setDrawerOpen(false);
            setEditingDriver(null);
            addToast({
              title: 'Driver updated',
              description: `${saved.name} (${saved.licenseClass}) saved.`,
              variant: 'success',
            });
          },
        },
      );
    } else {
      createDriverMutation.mutate(values, {
        onSuccess: (saved) => {
          setDrawerOpen(false);
          setEditingDriver(null);
          addToast({
            title: 'Driver added',
            description: `${saved.name} (${saved.licenseClass}) saved.`,
            variant: 'success',
          });
        },
      });
    }
  };

  const drivers = driversQuery.data ?? [];
  const depots = depotsQuery.data ?? [];
  const vehicles = vehiclesQuery.data ?? [];

  const stats = useMemo(() => {
    const active = drivers.filter((d) =>
      ['available', 'on_duty', 'driving'].includes(d.availability),
    ).length;
    const expiring = drivers.filter((d) => daysUntil(d.licenseExpiry) <= 30).length;
    const avgScore =
      drivers.length > 0
        ? Math.round(
            drivers.reduce((s, d) => s + d.performanceScore, 0) / drivers.length,
          )
        : 0;
    const openViolations = drivers.reduce(
      (sum, d) => sum + d.violations.filter((v) => !v.resolved).length,
      0,
    );
    return { total: drivers.length, active, expiring, avgScore, openViolations };
  }, [drivers]);

  const filteredCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return drivers.filter((d) => {
      if (availabilityFilter !== 'all' && d.availability !== availabilityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.licenseNumber.toLowerCase().includes(q) ||
        d.depotName.toLowerCase().includes(q) ||
        (d.assignedVehiclePlate ?? '').toLowerCase().includes(q)
      );
    });
  }, [drivers, cardSearch, availabilityFilter]);

  const tableFilters: TableFilterConfig<Driver>[] = useMemo(
    () => [
      {
        key: 'availability',
        label: 'Availability',
        options: [
          { label: 'Available', value: 'available' },
          { label: 'Driving', value: 'driving' },
          { label: 'On Duty', value: 'on_duty' },
          { label: 'Off Duty', value: 'off_duty' },
          { label: 'On Leave', value: 'on_leave' },
        ],
        predicate: (d, v) => d.availability === v,
      },
      {
        key: 'license',
        label: 'License Status',
        options: [
          { label: 'Expired', value: 'expired' },
          { label: 'Expiring < 30d', value: 'expiring' },
          { label: 'Valid', value: 'valid' },
        ],
        predicate: (d, v) => {
          const days = daysUntil(d.licenseExpiry);
          if (v === 'expired') return days < 0;
          if (v === 'expiring') return days >= 0 && days <= 30;
          return days > 30;
        },
      },
    ],
    [],
  );

  const columns: ColumnDef<Driver>[] = useMemo(
    () => [
      {
        key: 'name',
        header: 'Driver',
        sortable: true,
        sortValue: (d) => d.name,
        render: (d) => (
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              {d.avatarInitials}
            </div>
            <div>
              <p className="font-semibold text-ink">{d.name}</p>
              <p className="text-[11px] text-muted">{d.depotName}</p>
            </div>
          </div>
        ),
      },
      {
        key: 'licenseExpiry',
        header: 'License & Expiry',
        sortable: true,
        sortValue: (d) => d.licenseExpiry,
        render: (d) => {
          const meta = getLicenseMeta(d.licenseExpiry);
          return (
            <div className="space-y-1">
              <p className="font-mono text-xs text-ink">
                {d.licenseClass} • {d.licenseNumber}
              </p>
              <StatusBadge label={meta.label} variant={meta.variant} />
            </div>
          );
        },
      },
      {
        key: 'availability',
        header: 'Availability',
        sortable: true,
        render: (d) => <StatusBadge status={d.availability} />,
      },
      {
        key: 'performanceScore',
        header: 'Performance',
        sortable: true,
        sortValue: (d) => d.performanceScore,
        render: (d) => (
          <div className="w-28 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-ink">{d.performanceScore}/100</span>
              <span className="text-[11px] text-muted">{formatPercent(d.onTimeRate)}</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className={cn(
                  'h-full rounded-full',
                  d.performanceScore >= 92
                    ? 'bg-lime-500'
                    : d.performanceScore >= 85
                      ? 'bg-brand-600'
                      : 'bg-amber-500',
                )}
                style={{ width: `${d.performanceScore}%` }}
              />
            </div>
          </div>
        ),
      },
      {
        key: 'assignedVehiclePlate',
        header: 'Assigned Vehicle',
        sortable: true,
        sortValue: (d) => d.assignedVehiclePlate ?? 'zzz',
        render: (d) =>
          d.assignedVehiclePlate && d.assignedVehicleId ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/fleet/${d.assignedVehicleId}`);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-subtle px-2.5 py-1 text-xs font-semibold text-ink hover:border-brand-400 hover:text-brand-700"
            >
              <Truck className="h-3.5 w-3.5 text-brand-600" />
              {d.assignedVehiclePlate}
            </button>
          ) : (
            <span className="text-xs italic text-muted">Unassigned</span>
          ),
      },
      ...(canWriteDrivers
        ? [
            {
              key: 'actions',
              header: 'Actions',
              align: 'right' as const,
              render: (d: Driver) => (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingDriver(d);
                    setDrawerOpen(true);
                  }}
                  aria-label={`Edit ${d.name}`}
                  className="rounded-lg p-1.5 text-muted hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-950/60"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              ),
            },
          ]
        : []),
    ],
    [canWriteDrivers, navigate],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Drivers Directory</h1>
          <p className="mt-1 text-sm text-muted">
            Monitor {stats.total} licensed EU &amp; US drivers, CDL compliance, safety scores, and HOS capacity.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            role="group"
            aria-label="Toggle drivers layout"
            className="inline-flex rounded-full border border-border bg-subtle p-1"
          >
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-pressed={viewMode === 'cards'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all',
                viewMode === 'cards' ? 'bg-brand-600 text-white shadow-sm' : 'text-muted hover:text-ink',
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all',
                viewMode === 'table' ? 'bg-brand-600 text-white shadow-sm' : 'text-muted hover:text-ink',
              )}
            >
              <Table2 className="h-3.5 w-3.5" />
              Table
            </button>
          </div>

          {canWriteDrivers && (
            <button
              type="button"
              onClick={() => {
                setEditingDriver(null);
                setDrawerOpen(true);
              }}
              className="haulora-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Add Driver
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Active & Available"
          value={`${stats.active} / ${stats.total}`}
          subtitle="Ready or currently on route"
          accent="lime"
          icon={<Users className="h-5 w-5" />}
        />
        <KpiCard
          title="Avg Safety Score"
          value={`${stats.avgScore} / 100`}
          subtitle="Fleet telematics benchmark"
          accent="brand"
          icon={<Award className="h-5 w-5" />}
        />
        <KpiCard
          title="License Alerts"
          value={stats.expiring}
          subtitle="Expired or expiring <30 days"
          accent={stats.expiring > 0 ? 'rose' : 'lime'}
          icon={<AlertTriangle className="h-5 w-5" />}
        />
        <KpiCard
          title="Open Violations"
          value={stats.openViolations}
          subtitle="Requiring supervisor review"
          accent={stats.openViolations > 0 ? 'amber' : 'lime'}
          icon={<ShieldCheck className="h-5 w-5" />}
        />
      </div>

      {/* Content */}
      {viewMode === 'table' ? (
        <DataTable
          data={drivers}
          columns={columns}
          getRowId={(d) => d.id}
          searchPlaceholder="Search driver name, license, vehicle..."
          filters={tableFilters}
          pageSize={10}
          loading={driversQuery.isLoading}
          error={
            driversQuery.isError
              ? driversQuery.error instanceof Error
                ? driversQuery.error.message
                : 'Failed to load drivers.'
              : null
          }
          onRetry={() => driversQuery.refetch()}
          onRowClick={(d) => navigate(`/drivers/${d.id}`)}
        />
      ) : driversQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : driversQuery.isError ? (
        <ErrorState
          message={
            driversQuery.error instanceof Error
              ? driversQuery.error.message
              : 'Failed to load drivers.'
          }
          onRetry={() => driversQuery.refetch()}
        />
      ) : (
        <div className="space-y-4">
          {/* Card Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={cardSearch}
                onChange={(e) => setCardSearch(e.target.value)}
                placeholder="Search drivers, license, plate..."
                aria-label="Search drivers"
                className="haulora-input rounded-full pl-9 py-1.5"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['all', 'driving', 'available', 'on_duty', 'off_duty'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setAvailabilityFilter(status)}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-xs font-semibold transition-all',
                    availabilityFilter === status
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'bg-subtle text-muted hover:text-ink',
                  )}
                >
                  {status === 'all' ? 'All Drivers' : status.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {filteredCards.length === 0 ? (
            <EmptyState
              title="No drivers matched"
              description="Adjust your search or availability filter to view drivers."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setCardSearch('');
                    setAvailabilityFilter('all');
                  }}
                  className="haulora-btn-secondary"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredCards.map((driver) => {
                const lic = getLicenseMeta(driver.licenseExpiry);
                return (
                  <article
                    key={driver.id}
                    onClick={() => navigate(`/drivers/${driver.id}`)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/drivers/${driver.id}`);
                      }
                    }}
                    className="haulora-card-interactive flex cursor-pointer flex-col justify-between p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-sm font-bold text-white shadow-sm">
                            {driver.avatarInitials}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-bold text-ink">
                              {driver.name}
                            </h3>
                            <p className="truncate text-xs text-muted">{driver.depotName}</p>
                          </div>
                        </div>
                        <StatusBadge status={driver.availability} />
                      </div>

                      <div className="mt-4 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted">Performance Score</span>
                          <span className="font-bold text-ink">{driver.performanceScore}/100</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              driver.performanceScore >= 92
                                ? 'bg-lime-500'
                                : driver.performanceScore >= 85
                                  ? 'bg-brand-600'
                                  : 'bg-amber-500',
                            )}
                            style={{ width: `${driver.performanceScore}%` }}
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="font-mono text-[11px] font-medium text-muted">
                            {driver.licenseClass} • {driver.licenseNumber}
                          </span>
                          <StatusBadge label={lic.label} variant={lic.variant} />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
                      {driver.assignedVehiclePlate ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                          <Truck className="h-3.5 w-3.5 text-brand-600" />
                          {driver.assignedVehiclePlate}
                        </span>
                      ) : (
                        <span className="italic text-muted">No truck assigned</span>
                      )}
                      <span className="text-muted">
                        {driver.totalTrips} trips • {formatDistance(driver.totalKm)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      <DriverFormDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingDriver(null);
        }}
        driver={editingDriver}
        depots={depots}
        vehicles={vehicles}
        submitting={createDriverMutation.isPending || updateDriverMutation.isPending}
        serverError={editingDriver ? updateDriverMutation.error : createDriverMutation.error}
        onSubmit={handleSaveDriver}
      />
    </div>
  );
}
