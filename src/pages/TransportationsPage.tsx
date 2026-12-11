import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Package,
  Plus,
  Route,
  Truck,
} from 'lucide-react';
import { useCreateShipment, useShipments, useShipmentsPage } from '@/features/shipments/hooks';
import { useAllVehicles } from '@/features/vehicles/hooks';
import { useDrivers } from '@/features/drivers/hooks';
import {
  DataTable,
  KpiCard,
  StatusBadge,
  type ColumnDef,
  type SortState,
  type TableFilterConfig,
} from '@/components/shared';
import { CreateShipmentModal } from '@/features/transportations/CreateShipmentModal';
import type { Shipment, ShipmentStatus } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useDebounce } from '@/hooks/useDebounce';
import { useUIStore } from '@/stores/useUIStore';
import {
  formatCurrency,
  formatDateTime,
  formatDistance,
  formatWeight,
} from '@/lib/format';
import { cn } from '@/lib/cn';

const STATUS_TABS: Array<{ id: 'all' | ShipmentStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'queued', label: 'Queued' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'loading', label: 'Loading' },
  { id: 'in_transit', label: 'In Transit' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'delayed', label: 'Delayed' },
];

export function TransportationsPage() {
  const navigate = useNavigate();
  const canWriteShipments = useCan('transportations:write');
  const addToast = useUIStore((s) => s.addToast);

  const [statusTab, setStatusTab] = useState<'all' | ShipmentStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Server-side list controls: ?filter[status]=&filter[region]=&sort=&page=&per_page=&q=
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [sortState, setSortState] = useState<SortState | null>({
    key: 'estimatedArrival',
    direction: 'desc',
  });
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const sortParam = sortState
    ? `${sortState.direction === 'desc' ? '-' : ''}${sortState.key}`
    : undefined;

  const shipmentsPageQuery = useShipmentsPage({
    q: debouncedSearch,
    sort: sortParam,
    page,
    perPage: pageSize,
    filter: {
      status: statusTab === 'all' ? undefined : statusTab,
      region: filterValues.region,
    },
  });

  const kpiShipmentsQuery = useShipments();
  const vehiclesQuery = useAllVehicles();
  const driversQuery = useDrivers();
  const createMutation = useCreateShipment();

  const shipments = shipmentsPageQuery.data?.data ?? [];
  const totalCount = shipmentsPageQuery.data?.meta.total ?? shipments.length;
  const kpiPool = kpiShipmentsQuery.data ?? shipments;

  const countsByStatus = useMemo(() => {
    const counts: Record<string, number> = { all: kpiPool.length };
    for (const s of kpiPool) {
      counts[s.status] = (counts[s.status] ?? 0) + 1;
    }
    return counts;
  }, [kpiPool]);

  const filters: TableFilterConfig<Shipment>[] = useMemo(
    () => [
      {
        key: 'region',
        label: 'Regions',
        options: [
          { label: 'Europe (EU)', value: 'EU' },
          { label: 'United States (US)', value: 'US' },
        ],
        predicate: (s, val) => s.region === val,
      },
    ],
    [],
  );

  const columns: ColumnDef<Shipment>[] = useMemo(
    () => [
      {
        key: 'reference',
        header: 'Shipment',
        sortable: true,
        sortValue: (s) => s.reference,
        render: (s) => (
          <div>
            <p className="font-bold text-brand-700 dark:text-brand-300">{s.reference}</p>
            <p className="text-[11px] text-muted truncate max-w-[160px]">{s.customer}</p>
          </div>
        ),
      },
      {
        key: 'route',
        header: 'Corridor',
        render: (s) => (
          <div>
            <p className="text-xs font-semibold text-ink">
              {s.origin.city} → {s.destination.city}
            </p>
            <p className="text-[11px] text-muted">
              {s.region} • {formatDistance(s.distanceKm)} • {s.freightUnitsCount ?? s.freightUnits.length} units
            </p>
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (s) => <StatusBadge status={s.status} />,
      },
      {
        key: 'vehiclePlate',
        header: 'Vehicle & Driver',
        render: (s) =>
          s.vehiclePlate ? (
            <div>
              <p className="font-mono text-xs font-semibold text-ink">{s.vehiclePlate}</p>
              <p className="text-[11px] text-muted">{s.driverName ?? 'Unassigned'}</p>
            </div>
          ) : (
            <span className="text-xs italic text-muted">Unassigned</span>
          ),
      },
      {
        key: 'weightKg',
        header: 'Weight',
        sortable: true,
        sortValue: (s) => s.weightKg,
        align: 'right',
        render: (s) => <span className="text-xs font-medium text-ink">{formatWeight(s.weightKg)}</span>,
      },
      {
        key: 'estimatedArrival',
        header: 'ETA',
        sortable: true,
        sortValue: (s) => s.estimatedArrival,
        render: (s) => (
          <span className="text-xs text-muted">{formatDateTime(s.estimatedArrival)}</span>
        ),
      },
      {
        key: 'revenueUsd',
        header: 'Value',
        sortable: true,
        sortValue: (s) => s.revenueUsd,
        align: 'right',
        render: (s) => (
          <span className="text-xs font-bold text-ink">{formatCurrency(s.revenueUsd)}</span>
        ),
      },
      {
        key: 'customerPortal',
        header: 'Customer Link',
        align: 'right',
        render: (s) =>
          s.trackingToken ? (
            <div
              className="inline-flex items-center justify-end gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => {
                  const url = `${window.location.origin}/track/${s.trackingToken}`;
                  void navigator.clipboard?.writeText(url);
                  setCopiedId(s.id);
                  addToast({
                    title: `Tracking link copied (${s.reference})`,
                    description: 'Share this public link with the customer — no login needed.',
                    variant: 'success',
                  });
                  window.setTimeout(() => setCopiedId((prev) => (prev === s.id ? null : prev)), 2000);
                }}
                title="Copy public tracking link"
                aria-label={`Copy public tracking link for ${s.reference}`}
                className="rounded-lg border border-border bg-card p-1.5 text-muted transition-colors hover:border-brand-400 hover:text-brand-600"
              >
                {copiedId === s.id ? (
                  <Check className="h-3.5 w-3.5 text-lime-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <a
                href={`/track/${s.trackingToken}`}
                target="_blank"
                rel="noopener noreferrer"
                title={`Open public tracking portal (${s.trackingViewCount ?? 0} views)`}
                aria-label={`Open public tracking portal for ${s.reference}`}
                className="rounded-lg border border-border bg-card p-1.5 text-muted transition-colors hover:border-brand-400 hover:text-brand-600"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            <span className="text-[11px] text-muted">—</span>
          ),
      },
    ],
    [addToast, copiedId],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Transportations &amp; Shipments
          </h1>
          <p className="mt-1 text-sm text-muted">
            End-to-end freight order execution across {countsByStatus.all ?? totalCount} European and US lanes.
          </p>
        </div>

        {canWriteShipments && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="haulora-btn-primary"
          >
            <Plus className="h-4 w-4" />
            Create Shipment
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="In Transit"
          value={countsByStatus.in_transit ?? 0}
          subtitle="Active highway corridors"
          accent="brand"
          icon={<Truck className="h-5 w-5" />}
        />
        <KpiCard
          title="Delivered"
          value={countsByStatus.delivered ?? 0}
          subtitle="Signed POD completed"
          accent="lime"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <KpiCard
          title="Queued & Loading"
          value={(countsByStatus.queued ?? 0) + (countsByStatus.loading ?? 0) + (countsByStatus.scheduled ?? 0)}
          subtitle="Upcoming dock departures"
          accent="brand"
          icon={<Package className="h-5 w-5" />}
        />
        <KpiCard
          title="Delayed Exceptions"
          value={countsByStatus.delayed ?? 0}
          subtitle="Requires dispatcher action"
          accent={(countsByStatus.delayed ?? 0) > 0 ? 'rose' : 'lime'}
          icon={<AlertTriangle className="h-5 w-5" />}
        />
      </div>

      {/* Status Pill Tabs */}
      <div
        role="tablist"
        aria-label="Filter shipments by status"
        className="scrollbar-thin flex items-center gap-1.5 overflow-x-auto rounded-full bg-subtle p-1 w-fit max-w-full"
      >
        {STATUS_TABS.map((tab) => {
          const active = statusTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => {
                setStatusTab(tab.id);
                setPage(1);
              }}
              className={cn(
                'haulora-pill text-xs px-3.5 py-1.5 whitespace-nowrap',
                active ? 'haulora-pill-active' : 'haulora-pill-idle',
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-card text-muted border border-border',
                )}
              >
                {countsByStatus[tab.id] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Server-Side Paginated / Filtered / Sorted Shipments Table */}
      <DataTable
        data={shipments}
        columns={columns}
        getRowId={(s) => s.id}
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
        searchPlaceholder="Search reference, customer, city, plate..."
        filters={filters}
        pageSize={pageSize}
        loading={shipmentsPageQuery.isLoading}
        error={
          shipmentsPageQuery.isError
            ? shipmentsPageQuery.error instanceof Error
              ? shipmentsPageQuery.error.message
              : 'Unable to load shipments.'
            : null
        }
        onRetry={() => void shipmentsPageQuery.refetch()}
        onRowClick={(s) => navigate(`/transportations/${s.id}`)}
        toolbarExtra={
          <button
            type="button"
            onClick={() => navigate('/dispatch')}
            className="haulora-btn-secondary py-1.5 text-xs"
          >
            <Route className="h-3.5 w-3.5 text-brand-600" />
            Dispatch Board
          </button>
        }
      />

      <CreateShipmentModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        vehicles={vehiclesQuery.data ?? []}
        drivers={driversQuery.data ?? []}
        submitting={createMutation.isPending}
        onSubmit={(values) =>
          createMutation.mutate(values, {
            onSuccess: (created) => {
              setCreateOpen(false);
              addToast({
                title: `Shipment ${created.reference} created`,
                description: `${created.origin.city} → ${created.destination.city} added to ${created.status}.`,
                variant: 'success',
              });
            },
          })
        }
      />
    </div>
  );
}
