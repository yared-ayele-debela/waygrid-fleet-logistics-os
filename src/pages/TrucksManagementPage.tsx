import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Clock,
  Package,
  Scale,
  Search,
  Snowflake,
  Truck,
} from 'lucide-react';
import { useAllVehicles } from '@/features/vehicles/hooks';
import { useShipments } from '@/features/shipments/hooks';
import {
  useAssignUnitToBay,
  useSaveLoadPlan,
  useVehicleLoadPlan,
} from '@/features/loadPlanning/hooks';
import {
  EmptyState,
  ErrorState,
  GanttChart,
  SkeletonChart,
  StatusBadge,
  TruckBayView,
  type GanttRow,
} from '@/components/shared';
import { useUIStore } from '@/stores/useUIStore';
import { formatWeight } from '@/lib/format';
import { cn } from '@/lib/cn';

export function TrucksManagementPage() {
  const navigate = useNavigate();
  const addToast = useUIStore((s) => s.addToast);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [selectedBayId, setSelectedBayId] = useState<string | null>(null);
  const [unitSearch, setUnitSearch] = useState('');

  const vehiclesQuery = useAllVehicles();
  const shipmentsQuery = useShipments();

  const heavyTrucks = useMemo(
    () =>
      (vehiclesQuery.data ?? []).filter((v) =>
        ['Semi-Truck', 'Refrigerated', 'Box Truck'].includes(v.type),
      ),
    [vehiclesQuery.data],
  );

  const activeVehicleId = selectedVehicleId || heavyTrucks[0]?.id || '';

  useEffect(() => {
    if (!selectedVehicleId && heavyTrucks[0]?.id) {
      setSelectedVehicleId(heavyTrucks[0].id);
    }
  }, [selectedVehicleId, heavyTrucks]);

  const planQuery = useVehicleLoadPlan(activeVehicleId);
  const assignBayMutation = useAssignUnitToBay(activeVehicleId);
  const savePlanMutation = useSaveLoadPlan();

  const activeVehicle =
    heavyTrucks.find((v) => v.id === activeVehicleId) ?? heavyTrucks[0];
  const plan = planQuery.data;

  const metrics = useMemo(() => {
    if (!plan) {
      return {
        loadedKg: 0,
        loadedPct: 0,
        rearPct: 50,
        frontPct: 50,
        overloadedBays: 0,
        loadedUnitsCount: 0,
      };
    }

    let rearKg = 0;
    let frontKg = 0;
    let overloadedBays = 0;
    let loadedUnitsCount = 0;

    for (const bay of plan.bays) {
      const bayKg = bay.unitIds.reduce(
        (sum, id) => sum + (plan.unitsById[id]?.weightKg ?? 0),
        0,
      );
      loadedUnitsCount += bay.unitIds.length;
      if (bayKg > bay.maxWeightKg) overloadedBays += 1;
      if (bay.col < 3) rearKg += bayKg;
      else frontKg += bayKg;
    }

    const loadedKg = rearKg + frontKg;
    const loadedPct =
      plan.maxCapacityKg > 0 ? Math.round((loadedKg / plan.maxCapacityKg) * 100) : 0;
    const rearPct = loadedKg > 0 ? Math.round((rearKg / loadedKg) * 100) : 50;
    const frontPct = 100 - rearPct;

    return { loadedKg, loadedPct, rearPct, frontPct, overloadedBays, loadedUnitsCount };
  }, [plan]);

  const allUnits = useMemo(() => {
    if (!plan) return [];
    const q = unitSearch.trim().toLowerCase();
    return Object.values(plan.unitsById).filter((u) => {
      if (!q) return true;
      return (
        u.code.toLowerCase().includes(q) ||
        u.name.toLowerCase().includes(q) ||
        u.category.toLowerCase().includes(q)
      );
    });
  }, [plan, unitSearch]);

  const handleAssignUnitToBay = (unitId: string, bayId: string) => {
    if (!plan) return;
    const targetBay = plan.bays.find((b) => b.id === bayId);
    assignBayMutation.mutate(
      { planId: plan.id, freightUnitId: unitId, bayId },
      {
        onSuccess: () =>
          addToast({
            title: `Loaded ${plan.unitsById[unitId]?.code ?? 'unit'} into ${targetBay?.label ?? 'bay'}`,
            variant: 'success',
          }),
        onError: (err) =>
          addToast({
            title: 'Bay assignment reverted',
            description: err instanceof Error ? err.message : 'Unable to assign unit to bay.',
            variant: 'error',
          }),
      },
    );
  };

  const handleRemoveUnitFromBay = (unitId: string, bayId: string) => {
    if (!plan) return;
    const next = structuredClone(plan);
    const bay = next.bays.find((b) => b.id === bayId);
    if (bay) {
      bay.unitIds = bay.unitIds.filter((id) => id !== unitId);
    }
    if (next.unitsById[unitId]) {
      next.unitsById[unitId].bayId = null;
    }
    const assignedIds = new Set(next.bays.flatMap((b) => b.unitIds));
    next.unassignedUnits = Object.values(next.unitsById).filter(
      (u) => !assignedIds.has(u.id),
    );
    savePlanMutation.mutate(next);
  };

  const shipmentStatusCounts = useMemo(() => {
    const list = shipmentsQuery.data ?? [];
    return {
      loading: list.filter((s) => s.status === 'loading').length,
      in_transit: list.filter((s) => s.status === 'in_transit').length,
      delivered: list.filter((s) => s.status === 'delivered').length,
      delayed: list.filter((s) => s.status === 'delayed').length,
    };
  }, [shipmentsQuery.data]);

  const ganttRows: GanttRow[] = useMemo(() => {
    const shipments = shipmentsQuery.data ?? [];
    return heavyTrucks.slice(0, 6).map((truck, idx) => {
      const truckShipments = shipments.filter((s) => s.vehicleId === truck.id).slice(0, 2);
      const bars =
        truckShipments.length > 0
          ? truckShipments.map((s, bIdx) => ({
              id: s.id,
              label: `${s.reference} • ${s.origin.city} → ${s.destination.city}`,
              sublabel: `${formatWeight(s.weightKg)}`,
              startHour: 6.5 + bIdx * 7 + (idx % 3),
              durationHours: 4.5 + (bIdx % 2) * 1.5,
              variant: (s.status === 'delivered'
                ? 'lime'
                : s.status === 'delayed'
                  ? 'rose'
                  : s.status === 'loading'
                    ? 'sky'
                    : 'brand') as 'lime' | 'rose' | 'sky' | 'brand',
              progressPct: s.progressPct,
            }))
          : [
              {
                id: `slot-${truck.id}`,
                label: `Dock Staging • ${truck.depotName.split(' ')[0]}`,
                sublabel: 'Ready for dispatch',
                startHour: 8 + (idx % 4),
                durationHours: 4,
                variant: 'amber' as const,
                progressPct: 35,
              },
            ];

      return {
        id: truck.id,
        title: truck.plate,
        subtitle: `${truck.make} ${truck.model}`,
        bars,
      };
    });
  }, [heavyTrucks, shipmentsQuery.data]);

  if (vehiclesQuery.isLoading || planQuery.isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonChart heightClass="h-72" />
        <SkeletonChart heightClass="h-64" />
      </div>
    );
  }

  if (vehiclesQuery.isError || planQuery.isError || !plan || !activeVehicle) {
    return (
      <ErrorState
        title="Trucks Management Unavailable"
        message="Unable to load bay configuration or fleet schedule."
        onRetry={() => {
          vehiclesQuery.refetch();
          planQuery.refetch();
        }}
      />
    );
  }

  const selectedBay = plan.bays.find((b) => b.id === selectedBayId) ?? plan.bays[0];
  const selectedBayUnits = selectedBay
    ? selectedBay.unitIds
        .map((id) => plan.unitsById[id])
        .filter((u): u is NonNullable<typeof u> => Boolean(u))
    : [];

  return (
    <div className="space-y-6">
      {/* Header & Truck Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Trucks Management</h1>
            <StatusBadge status={activeVehicle.status} size="md" />
          </div>
          <p className="mt-1 text-sm text-muted">
            Visual trailer bay allocation, live load planning metrics, freight manifest, and dock Gantt schedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select active truck"
            value={activeVehicle.id}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
            className="haulora-input w-auto rounded-full py-2 text-xs font-semibold"
          >
            {heavyTrucks.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} — {v.make} {v.model} ({v.region})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => navigate('/load-planning')}
            className="haulora-btn-primary"
          >
            <Boxes className="h-4 w-4" />
            Full Load Planner
          </button>
        </div>
      </div>

      {/* Hero Section: Side-View Truck Bay Grid + Load Planning Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <TruckBayView
            vehiclePlate={activeVehicle.plate}
            vehicleModel={`${activeVehicle.make} ${activeVehicle.model} • ${activeVehicle.type}`}
            bays={plan.bays}
            unitsById={plan.unitsById}
            selectedBayId={selectedBayId}
            onSelectBay={setSelectedBayId}
            onDropUnitToBay={handleAssignUnitToBay}
            onRemoveUnitFromBay={handleRemoveUnitFromBay}
          />

          {/* Shipment Status Cards Row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: 'Loading at Dock',
                count: shipmentStatusCounts.loading,
                icon: Clock,
                tone: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900',
              },
              {
                label: 'In Transit',
                count: shipmentStatusCounts.in_transit,
                icon: Truck,
                tone: 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-950/40 dark:text-brand-300 dark:border-brand-900',
              },
              {
                label: 'Delivered Today',
                count: shipmentStatusCounts.delivered,
                icon: CheckCircle2,
                tone: 'bg-lime-50 text-lime-800 border-lime-200 dark:bg-lime-950/40 dark:text-lime-300 dark:border-lime-900',
              },
              {
                label: 'Delayed Alerts',
                count: shipmentStatusCounts.delayed,
                icon: AlertTriangle,
                tone: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => navigate('/transportations')}
                  className={cn(
                    'flex items-center justify-between rounded-2xl border p-4 text-left transition-transform hover:-translate-y-0.5',
                    card.tone,
                  )}
                >
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
                      {card.label}
                    </p>
                    <p className="mt-1 text-2xl font-bold">{card.count}</p>
                  </div>
                  <Icon className="h-5 w-5 opacity-80" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Load Planning Panel */}
        <aside className="haulora-card p-5 xl:col-span-4 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-ink">Load Planning Panel</h2>
                <p className="text-xs text-muted">Live bay balance &amp; payload inspector</p>
              </div>
              <Scale className="h-5 w-5 text-brand-600" />
            </div>

            {/* Payload Utilization */}
            <div className="rounded-2xl bg-subtle/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted">Total Payload</span>
                <span className="font-bold text-ink">
                  {formatWeight(metrics.loadedKg)} / {formatWeight(plan.maxCapacityKg)} ({metrics.loadedPct}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    metrics.loadedPct > 100
                      ? 'bg-rose-500'
                      : metrics.loadedPct >= 85
                        ? 'bg-amber-400'
                        : 'bg-lime-400',
                  )}
                  style={{ width: `${Math.min(100, metrics.loadedPct)}%` }}
                />
              </div>

              {/* Axle Balance */}
              <div className="pt-2">
                <div className="flex items-center justify-between text-[11px] font-medium text-muted">
                  <span>Rear Axle: {metrics.rearPct}%</span>
                  <span>Front Axle: {metrics.frontPct}%</span>
                </div>
                <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className="bg-brand-600 transition-all"
                    style={{ width: `${metrics.rearPct}%` }}
                  />
                  <div
                    className="bg-lime-400 transition-all"
                    style={{ width: `${metrics.frontPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Selected Bay Inspector */}
            {selectedBay && (
              <div className="rounded-2xl border border-border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">
                    Selected Bay {selectedBay.label}
                  </span>
                  <span className="text-[11px] text-muted">
                    Cap: {formatWeight(selectedBay.maxWeightKg)}
                  </span>
                </div>

                {selectedBayUnits.length === 0 ? (
                  <p className="text-xs text-muted">
                    Empty bay. Drag any freight unit from the list below or click &ldquo;Load&rdquo;.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selectedBayUnits.map((unit) => (
                      <li
                        key={unit.id}
                        className="flex items-center justify-between rounded-xl bg-subtle px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-ink truncate">
                            {unit.code} • {unit.name}
                          </p>
                          <p className="text-[11px] text-muted">{formatWeight(unit.weightKg)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveUnitFromBay(unit.id, selectedBay.id)}
                          className="text-[11px] font-semibold text-rose-600 hover:underline"
                        >
                          Unload
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('/load-planning')}
            className="haulora-btn-secondary w-full"
          >
            Open Full Drag-and-Drop Planner
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </aside>
      </div>

      {/* Lower Grid: Freight Units List + Gantt Schedule */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Freight Units List */}
        <div className="haulora-card p-5 xl:col-span-5 flex flex-col">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Freight Units ({allUnits.length})
              </h2>
              <p className="text-xs text-muted">
                Drag onto a truck bay above or click to load into {selectedBay?.label}
              </p>
            </div>
            <div className="relative w-44">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={unitSearch}
                onChange={(e) => setUnitSearch(e.target.value)}
                placeholder="Filter units..."
                aria-label="Filter freight units"
                className="haulora-input rounded-full py-1 pl-8 text-xs"
              />
            </div>
          </div>

          {allUnits.length === 0 ? (
            <EmptyState title="No matching freight units" description="Clear the search input." />
          ) : (
            <ul className="scrollbar-thin max-h-[340px] space-y-2 overflow-y-auto pr-1">
              {allUnits.map((unit) => {
                const assignedBay = plan.bays.find((b) => b.unitIds.includes(unit.id));
                return (
                  <li
                    key={unit.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', unit.id);
                    }}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-border bg-subtle/40 p-2.5 transition-colors hover:border-brand-300 cursor-grab active:cursor-grabbing"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: unit.color }}
                      >
                        {unit.temperatureControlled ? (
                          <Snowflake className="h-3.5 w-3.5" />
                        ) : (
                          <Package className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">
                          {unit.code} • {unit.name}
                        </p>
                        <p className="text-[11px] text-muted">
                          {formatWeight(unit.weightKg)} • {unit.volumeM3} m³
                        </p>
                      </div>
                    </div>

                    {assignedBay ? (
                      <span className="shrink-0 rounded-full bg-lime-100 px-2.5 py-0.5 text-[11px] font-bold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
                        Bay {assignedBay.label}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          selectedBay && handleAssignUnitToBay(unit.id, selectedBay.id)
                        }
                        className="shrink-0 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-700"
                      >
                        Load → {selectedBay?.label}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Gantt Chart */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">Fleet Bay &amp; Transit Gantt</h2>
              <p className="text-xs text-muted">
                Today&apos;s loading &amp; corridor windows (06:00 – 22:00) — click any bar to inspect shipment
              </p>
            </div>
          </div>

          <GanttChart
            rows={ganttRows}
            startHour={6}
            endHour={22}
            currentHour={13.5}
            onBarClick={(bar) => {
              if (!bar.id.startsWith('slot-')) {
                navigate(`/transportations/${bar.id}`);
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
