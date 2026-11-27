import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Edit3,
  LayoutGrid,
  Plus,
  Trash2,
  Truck,
  Wrench,
  Zap,
} from 'lucide-react';
import { useDrivers } from '@/features/drivers/hooks';
import type { VehicleInput } from '@/api/vehicles';
import {
  useAllVehicles,
  useCreateVehicle,
  useDeleteVehicle,
  useDepots,
  useUpdateVehicle,
  useVehicles,
} from '@/features/vehicles/hooks';
import {
  ConfirmDialog,
  DataTable,
  KpiCard,
  StatusBadge,
  type ColumnDef,
  type SortState,
  type TableFilterConfig,
} from '@/components/shared';
import { RoleGuard } from '@/components/layout/RoleGuard';
import { VehicleFormDrawer } from '@/features/fleet/VehicleFormDrawer';
import type { Vehicle } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useDebounce } from '@/hooks/useDebounce';
import { useUIStore } from '@/stores/useUIStore';
import { daysUntil, formatDistance, formatShortDate, formatWeight } from '@/lib/format';

export function FleetPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const canManageVehicles = useCan('vehicles.manage');
  const canDeleteVehicles = useCan('vehicles.delete');
  const addToast = useUIStore((s) => s.addToast);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [deletingVehicle, setDeletingVehicle] = useState<Vehicle | null>(null);

  // Server-side list controls: ?filter[status]=&filter[type]=&filter[depot_id]=&sort=&page=&q=
  const queryFromUrl = searchParams.get('q') ?? '';
  const [search, setSearch] = useState(queryFromUrl);
  useEffect(() => {
    if (queryFromUrl && queryFromUrl !== search) {
      setSearch(queryFromUrl);
      setPage(1);
    }
  }, [queryFromUrl]);
  const debouncedSearch = useDebounce(search, 250);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [sortState, setSortState] = useState<SortState | null>({
    key: 'plate',
    direction: 'asc',
  });
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const sortParam = sortState
    ? `${sortState.direction === 'desc' ? '-' : ''}${sortState.key}`
    : undefined;

  const vehiclesQuery = useVehicles({
    q: debouncedSearch,
    sort: sortParam,
    page,
    perPage: pageSize,
    filter: {
      status: filterValues.status,
      type: filterValues.type,
      depotId: filterValues.depot,
    },
  });

  const allVehiclesQuery = useAllVehicles();
  const depotsQuery = useDepots();
  const driversQuery = useDrivers();

  const createMutation = useCreateVehicle();
  const updateMutation = useUpdateVehicle();
  const deleteMutation = useDeleteVehicle();

  const vehicles = vehiclesQuery.data?.data ?? [];
  const totalCount = vehiclesQuery.data?.meta.total ?? vehicles.length;
  const kpiPool = allVehiclesQuery.data ?? vehicles;
  const depots = depotsQuery.data ?? [];
  const drivers = driversQuery.data ?? [];

  const handleSaveVehicle = (values: VehicleInput) => {
    if (editingVehicle) {
      updateMutation.mutate(
        { id: editingVehicle.id, input: values },
        {
          onSuccess: (saved) => {
            setDrawerOpen(false);
            setEditingVehicle(null);
            addToast({
              title: 'Vehicle updated',
              description: `${saved.plate} (${saved.make} ${saved.model}) saved to fleet.`,
              variant: 'success',
            });
          },
        },
      );
      return;
    }

    createMutation.mutate(values, {
      onSuccess: (saved) => {
        setDrawerOpen(false);
        addToast({
          title: 'Vehicle registered',
          description: `${saved.plate} (${saved.make} ${saved.model}) added to fleet.`,
          variant: 'success',
        });
      },
    });
  };

  const handleDeleteVehicle = () => {
    if (!deletingVehicle) return;
    const plate = deletingVehicle.plate;
    deleteMutation.mutate(deletingVehicle.id, {
      onSuccess: () => {
        addToast({
          title: 'Vehicle removed',
          description: `${plate} has been archived from fleet records.`,
          variant: 'info',
        });
        setDeletingVehicle(null);
      },
    });
  };

  const stats = useMemo(() => {
    const active = kpiPool.filter((v) =>
      ['active', 'in_transit', 'loading'].includes(v.status),
    ).length;
    const maintenance = kpiPool.filter((v) =>
      ['maintenance', 'out_of_service'].includes(v.status),
    ).length;
    const electric = kpiPool.filter((v) => v.fuelType === 'Electric').length;
    const serviceDue = kpiPool.filter(
      (v) => v.nextServiceKm - v.odometerKm < 3000 || daysUntil(v.nextServiceDate) <= 14,
    ).length;
    return { total: kpiPool.length, active, maintenance, electric, serviceDue };
  }, [kpiPool]);

  const filters: TableFilterConfig<Vehicle>[] = useMemo(
    () => [
      {
        key: 'status',
        label: 'Statuses',
        options: [
          { label: 'Available / Active', value: 'active' },
          { label: 'In Transit', value: 'in_transit' },
          { label: 'Loading', value: 'loading' },
          { label: 'Maintenance', value: 'maintenance' },
          { label: 'Offline / Out of Service', value: 'out_of_service' },
        ],
        predicate: (row, val) => row.status === val,
      },
      {
        key: 'type',
        label: 'Types',
        options: [
          { label: 'Semi-Truck', value: 'Semi-Truck' },
          { label: 'Refrigerated', value: 'Refrigerated' },
          { label: 'Box Truck', value: 'Box Truck' },
          { label: 'Flatbed', value: 'Flatbed' },
          { label: 'Tanker', value: 'Tanker' },
          { label: 'Sprinter Van', value: 'Sprinter Van' },
        ],
        predicate: (row, val) => row.type === val,
      },
      {
        key: 'depot',
        label: 'Depots',
        options: depots.map((d) => ({ label: `${d.city} (${d.region})`, value: d.id })),
        predicate: (row, val) => row.depotId === val,
      },
    ],
    [depots],
  );

  const columns: ColumnDef<Vehicle>[] = useMemo(
    () => [
      {
        key: 'plate',
        header: 'Plate',
        sortable: true,
        sortValue: (v) => v.plate,
        render: (v) => (
          <div>
            <p className="font-bold text-ink">{v.plate}</p>
            <p className="text-[11px] text-muted">{v.depotName}</p>
          </div>
        ),
      },
      {
        key: 'model',
        header: 'Model',
        sortable: true,
        sortValue: (v) => `${v.make} ${v.model}`,
        render: (v) => (
          <div>
            <p className="font-medium text-ink">
              {v.make} {v.model}
            </p>
            <p className="text-[11px] text-muted">
              {v.year} • {v.fuelType}
            </p>
          </div>
        ),
      },
      {
        key: 'type',
        header: 'Type',
        sortable: true,
        render: (v) => <span className="text-xs font-medium text-ink">{v.type}</span>,
      },
      {
        key: 'capacityKg',
        header: 'Capacity',
        sortable: true,
        sortValue: (v) => v.capacityKg,
        render: (v) => (
          <div>
            <p className="text-xs font-semibold text-ink">{formatWeight(v.capacityKg)}</p>
            <p className="text-[11px] text-muted">{v.volumeM3} m³</p>
          </div>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        sortable: true,
        render: (v) => <StatusBadge status={v.status} />,
      },
      {
        key: 'driverName',
        header: 'Driver',
        render: (v) =>
          v.driverName ? (
            <span className="text-xs font-medium text-ink">{v.driverName}</span>
          ) : (
            <span className="text-xs italic text-muted">Unassigned</span>
          ),
      },
      {
        key: 'odometerKm',
        header: 'Odometer',
        sortable: true,
        sortValue: (v) => v.odometerKm,
        align: 'right',
        render: (v) => (
          <span className="font-mono text-xs text-ink">{formatDistance(v.odometerKm)}</span>
        ),
      },
      {
        key: 'nextServiceDate',
        header: 'Next Service',
        sortable: true,
        sortValue: (v) => v.nextServiceDate,
        render: (v) => {
          const days = daysUntil(v.nextServiceDate);
          const kmLeft = v.nextServiceKm - v.odometerKm;
          const isOverdue = days < 0 || kmLeft < 0;
          const isSoon = !isOverdue && (days <= 14 || kmLeft < 3000);
          return (
            <div>
              <p
                className={
                  isOverdue
                    ? 'text-xs font-semibold text-rose-600'
                    : isSoon
                      ? 'text-xs font-semibold text-amber-600'
                      : 'text-xs text-ink'
                }
              >
                {formatShortDate(v.nextServiceDate)}
              </p>
              <p className="text-[11px] text-muted">
                {kmLeft < 0
                  ? `${formatDistance(Math.abs(kmLeft))} overdue`
                  : `in ${formatDistance(kmLeft)}`}
              </p>
            </div>
          );
        },
      },
      ...(canManageVehicles || canDeleteVehicles
        ? [
            {
              key: 'actions',
              header: 'Actions',
              align: 'right' as const,
              render: (v: Vehicle) => (
                <div
                  className="flex items-center justify-end gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  {canManageVehicles && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingVehicle(v);
                        setDrawerOpen(true);
                      }}
                      aria-label={`Edit ${v.plate}`}
                      className="rounded-lg p-1.5 text-muted transition-colors hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-950/60"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                  )}
                  {canDeleteVehicles && (
                    <button
                      type="button"
                      onClick={() => setDeletingVehicle(v)}
                      aria-label={`Delete ${v.plate}`}
                      className="rounded-lg p-1.5 text-muted transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ),
            },
          ]
        : []),
    ],
    [canManageVehicles, canDeleteVehicles],
  );

  const activeMutationError = editingVehicle ? updateMutation.error : createMutation.error;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Fleet &amp; Vehicles</h1>
          <p className="mt-1 text-sm text-muted">
            Manage {stats.total} commercial trucks, trailers, and EV vans across EU and US hubs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <RoleGuard permission="load_plans.view">
            <button
              type="button"
              onClick={() => navigate('/trucks')}
              className="haulora-btn-secondary"
            >
              <LayoutGrid className="h-4 w-4 text-brand-600" />
              Trucks Bay View
            </button>
          </RoleGuard>
          <RoleGuard permission="vehicles.manage">
            <button
              type="button"
              onClick={() => {
                setEditingVehicle(null);
                setDrawerOpen(true);
              }}
              className="haulora-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Add Vehicle
            </button>
          </RoleGuard>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Active & En Route"
          value={`${stats.active} / ${stats.total}`}
          subtitle="Operational fleet availability"
          accent="lime"
          icon={<Truck className="h-5 w-5" />}
        />
        <KpiCard
          title="In Maintenance"
          value={stats.maintenance}
          subtitle="Workshop & offline"
          accent="amber"
          icon={<Wrench className="h-5 w-5" />}
        />
        <KpiCard
          title="Service Due / Overdue"
          value={stats.serviceDue}
          subtitle="Within 3,000 km or 14 days"
          accent="rose"
          icon={<AlertTriangle className="h-5 w-5" />}
        />
        <KpiCard
          title="Zero-Emission EVs"
          value={stats.electric}
          subtitle="Electric trucks & sprinters"
          accent="brand"
          icon={<Zap className="h-5 w-5" />}
        />
      </div>

      {/* Server-Side Paginated / Filtered / Sorted DataTable */}
      <DataTable
        data={vehicles}
        columns={columns}
        getRowId={(v) => v.id}
        manualMode
        totalCount={totalCount}
        currentPage={page}
        onPageChange={setPage}
        searchValue={search}
        onSearchChange={setSearch}
        filterValues={filterValues}
        onFilterChange={setFilterValues}
        sortState={sortState}
        onSortChange={setSortState}
        searchPlaceholder="Search plate, model, VIN, driver..."
        filters={filters}
        pageSize={pageSize}
        loading={vehiclesQuery.isLoading}
        error={
          vehiclesQuery.isError
            ? vehiclesQuery.error instanceof Error
              ? vehiclesQuery.error.message
              : 'Failed to load fleet vehicles.'
            : null
        }
        onRetry={() => void vehiclesQuery.refetch()}
        onRowClick={(v) => navigate(`/fleet/${v.id}`)}
        emptyTitle="No vehicles found"
        emptyDescription="No trucks match your active search or filter selections."
      />

      {/* Add / Edit Drawer */}
      <VehicleFormDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setEditingVehicle(null);
          createMutation.reset();
          updateMutation.reset();
        }}
        vehicle={editingVehicle}
        depots={depots}
        drivers={drivers}
        submitting={createMutation.isPending || updateMutation.isPending}
        serverError={activeMutationError}
        onSubmit={handleSaveVehicle}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingVehicle)}
        onClose={() => setDeletingVehicle(null)}
        onConfirm={handleDeleteVehicle}
        loading={deleteMutation.isPending}
        title={`Remove Vehicle ${deletingVehicle?.plate ?? ''}?`}
        description="This removes the unit from active fleet operations and unassigns it from upcoming dispatch queues."
        confirmLabel="Remove Vehicle"
      />
    </div>
  );
}
