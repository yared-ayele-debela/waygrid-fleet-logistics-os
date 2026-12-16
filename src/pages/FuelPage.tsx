import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  DollarSign,
  Droplets,
  Fuel,
  Gauge,
  Plus,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAddFuelEntry, useFuelLogs, useFuelOverview } from '@/features/fuel/hooks';
import { useAllVehicles } from '@/features/vehicles/hooks';
import { useDrivers } from '@/features/drivers/hooks';
import { useLiveTracking } from '@/features/tracking/hooks';
import {
  DataTable,
  ErrorState,
  KpiCard,
  SkeletonChart,
  SkeletonKpiGrid,
  StatusBadge,
  type ColumnDef,
  type SortState,
  type TableFilterConfig,
} from '@/components/shared';
import { AddFuelEntryModal } from '@/features/fuel/AddFuelEntryModal';
import type { FuelEntry } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useDebounce } from '@/hooks/useDebounce';
import { useUIStore } from '@/stores/useUIStore';
import { formatCurrency, formatNumber, formatShortDate } from '@/lib/format';

export function FuelPage() {
  const canWriteFuel = useCan('fuel:write');
  const addToast = useUIStore((s) => s.addToast);

  const [addOpen, setAddOpen] = useState(false);

  // Server-side list controls: ?filter[is_anomaly]=&sort=&page=&per_page=&q=
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [sortState, setSortState] = useState<SortState | null>({
    key: 'date',
    direction: 'desc',
  });
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const sortParam = sortState
    ? `${sortState.direction === 'desc' ? '-' : ''}${sortState.key}`
    : undefined;

  const fuelQuery = useFuelOverview();
  const fuelLogsQuery = useFuelLogs({
    q: debouncedSearch,
    sort: sortParam,
    page,
    perPage: pageSize,
    filter: {
      isAnomaly:
        filterValues.anomaly === 'anomaly'
          ? true
          : filterValues.anomaly === 'normal'
            ? false
            : undefined,
    },
  });
  const vehiclesQuery = useAllVehicles();
  const trackingQuery = useLiveTracking();
  const driversQuery = useDrivers();
  const addMutation = useAddFuelEntry();

  const selectableVehicles =
    vehiclesQuery.data && vehiclesQuery.data.length > 0
      ? vehiclesQuery.data
      : (trackingQuery.data?.vehicles.map((item) => item.vehicle) ?? []);

  const filters: TableFilterConfig<FuelEntry>[] = useMemo(
    () => [
      {
        key: 'anomaly',
        label: 'Audit Status',
        options: [
          { label: 'Anomaly Flagged', value: 'anomaly' },
          { label: 'Normal', value: 'normal' },
        ],
        predicate: (row, val) => (val === 'anomaly' ? row.anomaly : !row.anomaly),
      },
    ],
    [],
  );

  const columns: ColumnDef<FuelEntry>[] = useMemo(
    () => [
      {
        key: 'date',
        header: 'Date',
        sortable: true,
        sortValue: (f) => f.date,
        render: (f) => <span className="text-xs font-medium text-ink">{formatShortDate(f.date)}</span>,
      },
      {
        key: 'vehiclePlate',
        header: 'Vehicle & Driver',
        render: (f) => (
          <div>
            <p className="font-mono text-xs font-bold text-ink">{f.vehiclePlate}</p>
            <p className="text-[11px] text-muted">{f.driverName}</p>
          </div>
        ),
      },
      {
        key: 'station',
        header: 'Station',
        sortable: true,
        render: (f) => (
          <div>
            <p className="text-xs font-medium text-ink">{f.station}</p>
            <p className="text-[11px] text-muted">{f.city}</p>
          </div>
        ),
      },
      {
        key: 'liters',
        header: 'Volume',
        sortable: true,
        sortValue: (f) => f.liters,
        align: 'right',
        render: (f) => <span className="text-xs font-semibold text-ink">{f.liters} L</span>,
      },
      {
        key: 'litersPer100Km',
        header: 'Burn Rate',
        align: 'right',
        render: (f) => (
          <span
            className={
              f.anomaly
                ? 'text-xs font-bold text-rose-600'
                : 'text-xs font-semibold text-ink'
            }
          >
            {f.litersPer100Km} L/100km
          </span>
        ),
      },
      {
        key: 'costPerKmUsd',
        header: 'Cost / km',
        align: 'right',
        render: (f) => (
          <span className="text-xs font-medium text-ink">${f.costPerKmUsd.toFixed(2)}</span>
        ),
      },
      {
        key: 'anomaly',
        header: 'Audit Flag',
        sortable: true,
        sortValue: (f) => (f.anomaly ? 1 : 0),
        render: (f) =>
          f.anomaly ? (
            <div className="space-y-0.5">
              <StatusBadge label="Anomaly" variant="danger" />
              {f.anomalyReason && (
                <p className="max-w-[180px] text-[10px] text-rose-600">{f.anomalyReason}</p>
              )}
            </div>
          ) : (
            <StatusBadge label="Normal" variant="success" />
          ),
      },
      {
        key: 'totalCostUsd',
        header: 'Total',
        sortable: true,
        sortValue: (f) => f.totalCostUsd,
        align: 'right',
        render: (f) => (
          <span className="text-xs font-bold text-ink">{formatCurrency(f.totalCostUsd)}</span>
        ),
      },
    ],
    [],
  );

  if (fuelQuery.isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonKpiGrid count={4} />
        <SkeletonChart heightClass="h-64" />
      </div>
    );
  }

  if (fuelQuery.isError || !fuelQuery.data) {
    return (
      <ErrorState
        title="Fuel Ledger Unavailable"
        message={
          fuelQuery.error instanceof Error
            ? fuelQuery.error.message
            : 'Unable to load fuel logs.'
        }
        onRetry={() => fuelQuery.refetch()}
      />
    );
  }

  const { costPerKmTrend, summary } = fuelQuery.data;
  const pagedEntries = fuelLogsQuery.data?.data ?? [];
  const totalCount = fuelLogsQuery.data?.meta.total ?? pagedEntries.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Fuel &amp; Operating Costs</h1>
          <p className="mt-1 text-sm text-muted">
            Monitor fleet fuel cards, cost-per-kilometer trends, and automated burn-rate anomalies.
          </p>
        </div>

        {canWriteFuel && (
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="haulora-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Fuel Entry
          </button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Total Fuel Spend"
          value={formatCurrency(summary.totalSpendUsd)}
          subtitle={`${formatNumber(summary.totalLiters)} liters logged`}
          accent="brand"
          icon={<DollarSign className="h-5 w-5" />}
        />
        <KpiCard
          title="Avg Cost / km"
          value={`$${summary.avgCostPerKm.toFixed(2)}`}
          trend={{ value: -3.2, label: 'vs prior 30d', positiveIsGood: false }}
          accent="lime"
          icon={<Fuel className="h-5 w-5" />}
        />
        <KpiCard
          title="Avg Fleet Efficiency"
          value={`${summary.avgLitersPer100Km} L/100km`}
          subtitle="Diesel & LNG corridor baseline"
          accent="brand"
          icon={<Gauge className="h-5 w-5" />}
        />
        <KpiCard
          title="Anomaly Flags"
          value={summary.anomalyCount}
          subtitle="Exceeding 38 L/100km threshold"
          accent={summary.anomalyCount > 0 ? 'rose' : 'lime'}
          icon={<AlertTriangle className="h-5 w-5" />}
        />
      </div>

      {/* Cost per km Trend Chart */}
      <div className="haulora-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Cost per Kilometer Trend</h2>
            <p className="text-xs text-muted">Daily average fuel cost ($/km) across active fleet fills</p>
          </div>
          <Droplets className="h-5 w-5 text-brand-600" />
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={costPerKmTrend}>
              <defs>
                <linearGradient id="hauloraCostGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.22)" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis unit="$" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(val: number) => `$${val.toFixed(2)} / km`}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid rgba(148,163,184,0.25)',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="costPerKm"
                name="Cost / km"
                stroke="#7C3AED"
                strokeWidth={2.5}
                fill="url(#hauloraCostGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Server-Side Paginated / Filtered / Sorted Fuel Log Table */}
      <DataTable
        data={pagedEntries}
        columns={columns}
        getRowId={(f) => f.id}
        manualMode
        totalCount={totalCount}
        currentPage={page}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        filterValues={filterValues}
        onFilterChange={setFilterValues}
        sortState={sortState}
        onSortChange={(next) => {
          setSortState(next);
          setPage(1);
        }}
        searchPlaceholder="Search plate, driver, station..."
        filters={filters}
        pageSize={pageSize}
        loading={fuelLogsQuery.isLoading}
        error={
          fuelLogsQuery.isError
            ? fuelLogsQuery.error instanceof Error
              ? fuelLogsQuery.error.message
              : 'Unable to load fuel logs.'
            : null
        }
        onRetry={() => void fuelLogsQuery.refetch()}
      />

      <AddFuelEntryModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        vehicles={selectableVehicles}
        drivers={driversQuery.data ?? []}
        submitting={addMutation.isPending}
        onSubmit={(values) =>
          addMutation.mutate(values, {
            onSuccess: (created) => {
              setAddOpen(false);
              addToast({
                title: created.anomaly ? 'Fuel Entry Flagged as Anomaly' : 'Fuel Entry Logged',
                description: `${created.vehiclePlate} • ${created.liters} L (${created.litersPer100Km} L/100km).`,
                variant: created.anomaly ? 'warning' : 'success',
              });
            },
          })
        }
      />
    </div>
  );
}
