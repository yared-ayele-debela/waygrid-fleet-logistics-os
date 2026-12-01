import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Package,
  RotateCcw,
  Save,
  Scale,
  Snowflake,
  Trash2,
} from 'lucide-react';
import { useAllVehicles } from '@/features/vehicles/hooks';
import {
  useDuplicateLoadPlan,
  useSaveLoadPlan,
  useVehicleLoadPlan,
} from '@/features/loadPlanning/hooks';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Modal,
  SkeletonChart,
  StatusBadge,
  TruckBayView,
} from '@/components/shared';
import type { LoadPlan } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useUIStore } from '@/stores/useUIStore';
import { formatWeight } from '@/lib/format';
import { cn } from '@/lib/cn';

export function LoadPlanningPage() {
  const canEditPlans = useCan('load_plans.manage');
  const addToast = useUIStore((s) => s.addToast);

  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [selectedBayId, setSelectedBayId] = useState<string | null>(null);
  const [draftPlan, setDraftPlan] = useState<LoadPlan | null>(null);
  const [dirty, setDirty] = useState(false);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const [duplicateTargetId, setDuplicateTargetId] = useState('');

  const vehiclesQuery = useAllVehicles();
  const vehicles = vehiclesQuery.data ?? [];
  const activeVehicleId = selectedVehicleId || vehicles[0]?.id || '';

  useEffect(() => {
    if (!selectedVehicleId && vehicles[0]?.id) {
      setSelectedVehicleId(vehicles[0].id);
    }
    if (!duplicateTargetId && vehicles[1]?.id) {
      setDuplicateTargetId(vehicles[1].id);
    }
  }, [selectedVehicleId, duplicateTargetId, vehicles]);

  const planQuery = useVehicleLoadPlan(activeVehicleId);

  useEffect(() => {
    if (planQuery.data) {
      setDraftPlan(structuredClone(planQuery.data));
      setDirty(false);
    }
  }, [planQuery.data]);

  const saveMutation = useSaveLoadPlan();
  const duplicateMutation = useDuplicateLoadPlan();

  const activeVehicle = vehicles.find((v) => v.id === activeVehicleId) ?? vehicles[0];

  const analysis = useMemo(() => {
    if (!draftPlan) {
      return {
        totalKg: 0,
        totalM3: 0,
        capacityPct: 0,
        rearPct: 50,
        frontPct: 50,
        overloadedBays: [] as string[],
        totalOverloaded: false,
        imbalanced: false,
      };
    }

    let rearKg = 0;
    let frontKg = 0;
    let totalM3 = 0;
    const overloadedBays: string[] = [];

    for (const bay of draftPlan.bays) {
      let bayKg = 0;
      for (const uid of bay.unitIds) {
        const unit = draftPlan.unitsById[uid];
        if (!unit) continue;
        bayKg += unit.weightKg;
        totalM3 += unit.volumeM3;
      }
      if (bayKg > bay.maxWeightKg) {
        overloadedBays.push(`${bay.label} (${formatWeight(bayKg)} / ${formatWeight(bay.maxWeightKg)})`);
      }
      if (bay.col < 3) rearKg += bayKg;
      else frontKg += bayKg;
    }

    const totalKg = rearKg + frontKg;
    const capacityPct =
      draftPlan.maxCapacityKg > 0 ? Math.round((totalKg / draftPlan.maxCapacityKg) * 100) : 0;
    const rearPct = totalKg > 0 ? Math.round((rearKg / totalKg) * 100) : 50;
    const frontPct = 100 - rearPct;
    const imbalanced = totalKg > 0 && (rearPct > 65 || frontPct > 65);
    const totalOverloaded = totalKg > draftPlan.maxCapacityKg;

    return {
      totalKg,
      totalM3: Number(totalM3.toFixed(1)),
      capacityPct,
      rearPct,
      frontPct,
      overloadedBays,
      totalOverloaded,
      imbalanced,
    };
  }, [draftPlan]);

  const moveUnitToBay = (unitId: string, bayId: string) => {
    if (!draftPlan || !canEditPlans) return;
    const next = structuredClone(draftPlan);
    for (const b of next.bays) {
      b.unitIds = b.unitIds.filter((id) => id !== unitId);
    }
    const bay = next.bays.find((b) => b.id === bayId);
    if (!bay) return;
    bay.unitIds.push(unitId);
    if (next.unitsById[unitId]) next.unitsById[unitId].bayId = bayId;

    const loadedIds = new Set(next.bays.flatMap((b) => b.unitIds));
    next.unassignedUnits = Object.values(next.unitsById).filter((u) => !loadedIds.has(u.id));
    setDraftPlan(next);
    setDirty(true);
  };

  const removeUnitFromBay = (unitId: string, bayId: string) => {
    if (!draftPlan || !canEditPlans) return;
    const next = structuredClone(draftPlan);
    const bay = next.bays.find((b) => b.id === bayId);
    if (bay) bay.unitIds = bay.unitIds.filter((id) => id !== unitId);
    if (next.unitsById[unitId]) next.unitsById[unitId].bayId = null;

    const loadedIds = new Set(next.bays.flatMap((b) => b.unitIds));
    next.unassignedUnits = Object.values(next.unitsById).filter((u) => !loadedIds.has(u.id));
    setDraftPlan(next);
    setDirty(true);
  };

  const clearAllBays = () => {
    if (!draftPlan) return;
    const next = structuredClone(draftPlan);
    for (const b of next.bays) b.unitIds = [];
    for (const u of Object.values(next.unitsById)) u.bayId = null;
    next.unassignedUnits = Object.values(next.unitsById);
    setDraftPlan(next);
    setDirty(true);
    setClearDialogOpen(false);
    addToast({ title: 'All bays cleared', description: 'Units returned to staging pool.', variant: 'info' });
  };

  if (vehiclesQuery.isLoading || planQuery.isLoading || !draftPlan) {
    return (
      <div className="space-y-6">
        <SkeletonChart heightClass="h-80" />
      </div>
    );
  }

  if (vehiclesQuery.isError || planQuery.isError) {
    return (
      <ErrorState
        title="Unable to load bay planner"
        onRetry={() => {
          vehiclesQuery.refetch();
          planQuery.refetch();
        }}
      />
    );
  }

  const hasWarnings =
    analysis.overloadedBays.length > 0 || analysis.totalOverloaded || analysis.imbalanced;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Load Planning</h1>
            {dirty && <StatusBadge label="Unsaved Changes" variant="warning" />}
          </div>
          <p className="mt-1 text-sm text-muted">
            Drag &amp; drop freight units into trailer bays, monitor axle weight distribution, and prevent overloads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Choose truck for load planning"
            value={activeVehicleId}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
            className="haulora-input w-auto rounded-full py-2 text-xs font-semibold"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate} — {v.make} {v.model} ({formatWeight(v.capacityKg)})
              </option>
            ))}
          </select>

          {canEditPlans && (
            <>
              <button
                type="button"
                onClick={() => setDuplicateOpen(true)}
                className="haulora-btn-secondary py-2 text-xs"
              >
                <Copy className="h-3.5 w-3.5" />
                Duplicate
              </button>
              <button
                type="button"
                onClick={() => setClearDialogOpen(true)}
                className="haulora-btn-secondary py-2 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                Clear
              </button>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() =>
                  saveMutation.mutate(draftPlan, {
                    onSuccess: (saved) => {
                      setDirty(false);
                      addToast({
                        title: 'Load plan saved',
                        description: `Bay configuration persisted for ${saved.vehiclePlate}.`,
                        variant: 'success',
                      });
                    },
                    onError: (err) =>
                      addToast({
                        title: 'Load plan constraint violated',
                        description: err instanceof Error ? err.message : 'Unable to save load plan.',
                        variant: 'error',
                      }),
                  })
                }
                className="haulora-btn-primary py-2 text-xs"
              >
                <Save className="h-3.5 w-3.5" />
                {saveMutation.isPending ? 'Saving...' : 'Save Plan'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Overload & Axle Warnings Banner */}
      {hasWarnings && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200 space-y-1.5"
        >
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            Load Safety Warnings Detected
          </div>
          {analysis.totalOverloaded && (
            <p>
              • Gross payload ({formatWeight(analysis.totalKg)}) exceeds vehicle legal limit (
              {formatWeight(draftPlan.maxCapacityKg)}).
            </p>
          )}
          {analysis.overloadedBays.length > 0 && (
            <p>• Overloaded bay(s): {analysis.overloadedBays.join(', ')}.</p>
          )}
          {analysis.imbalanced && (
            <p>
              • Axle weight imbalance ({analysis.rearPct}% Rear / {analysis.frontPct}% Front).
              Redistribute units within 35–65% range.
            </p>
          )}
        </div>
      )}

      {/* Live Capacity & Weight-Balance Meters */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="haulora-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-muted">Payload Capacity</span>
            <span className="font-bold text-ink">
              {formatWeight(analysis.totalKg)} / {formatWeight(draftPlan.maxCapacityKg)} ({analysis.capacityPct}%)
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                analysis.totalOverloaded
                  ? 'bg-rose-500'
                  : analysis.capacityPct >= 85
                    ? 'bg-amber-400'
                    : 'bg-lime-400',
              )}
              style={{ width: `${Math.min(100, analysis.capacityPct)}%` }}
            />
          </div>
        </div>

        <div className="haulora-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-muted">
              <Scale className="h-3.5 w-3.5 text-brand-600" />
              Weight Balance (Rear / Front)
            </span>
            <StatusBadge
              label={analysis.imbalanced ? 'Imbalanced' : 'Balanced'}
              variant={analysis.imbalanced ? 'danger' : 'success'}
            />
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className="bg-brand-600 transition-all"
              style={{ width: `${analysis.rearPct}%` }}
            />
            <div
              className="bg-lime-400 transition-all"
              style={{ width: `${analysis.frontPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-medium text-muted">
            <span>Rear (Bays 1–3): {analysis.rearPct}%</span>
            <span>Front (Bays 4–6): {analysis.frontPct}%</span>
          </div>
        </div>

        <div className="haulora-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-muted">Cubic Volume Used</span>
            <span className="font-bold text-ink">
              {analysis.totalM3} m³ / {activeVehicle?.volumeM3 ?? 88} m³
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className="h-full rounded-full bg-brand-600 transition-all"
              style={{
                width: `${Math.min(
                  100,
                  Math.round((analysis.totalM3 / (activeVehicle?.volumeM3 ?? 88)) * 100),
                )}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Main Drag & Drop Canvas */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-3">
          <TruckBayView
            vehiclePlate={draftPlan.vehiclePlate}
            vehicleModel={
              activeVehicle
                ? `${activeVehicle.make} ${activeVehicle.model} • ${activeVehicle.type}`
                : undefined
            }
            bays={draftPlan.bays}
            unitsById={draftPlan.unitsById}
            selectedBayId={selectedBayId}
            onSelectBay={setSelectedBayId}
            onDropUnitToBay={moveUnitToBay}
            onRemoveUnitFromBay={removeUnitFromBay}
            interactive={canEditPlans}
          />
          <p className="text-xs text-muted">
            Tip: Drag units from the Staging Pool into any bay, drag between bays to rebalance weight, or double-click a loaded chip to return it to staging.
          </p>
        </div>

        {/* Unassigned Staging Pool */}
        <aside className="haulora-card p-5 xl:col-span-4 flex flex-col">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Staging Pool ({draftPlan.unassignedUnits.length})
              </h2>
              <p className="text-xs text-muted">Unloaded freight ready for bay assignment</p>
            </div>
            {dirty && (
              <button
                type="button"
                onClick={() => planQuery.data && setDraftPlan(structuredClone(planQuery.data))}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Revert
              </button>
            )}
          </div>

          {draftPlan.unassignedUnits.length === 0 ? (
            <EmptyState
              title="All Freight Units Loaded"
              description="Every staged pallet and crate is currently allocated to a trailer bay."
              className="flex-1"
            />
          ) : (
            <ul className="scrollbar-thin max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {draftPlan.unassignedUnits.map((unit) => (
                <li
                  key={unit.id}
                  draggable={canEditPlans}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', unit.id);
                  }}
                  className="rounded-2xl border border-border bg-subtle/50 p-3 transition-all hover:border-brand-400 cursor-grab active:cursor-grabbing"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: unit.color }}
                      >
                        {unit.temperatureControlled ? (
                          <Snowflake className="h-4 w-4" />
                        ) : (
                          <Package className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-ink">
                          {unit.code} • {unit.name}
                        </p>
                        <p className="text-[11px] text-muted">
                          {formatWeight(unit.weightKg)} • {unit.volumeM3} m³ • {unit.category}
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={unit.priority} />
                  </div>

                  {canEditPlans && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/70 pt-2">
                      <span className="text-[11px] text-muted">Quick place:</span>
                      <select
                        aria-label={`Assign ${unit.code} to bay`}
                        defaultValue=""
                        onChange={(e) => {
                          if (e.target.value) {
                            moveUnitToBay(unit.id, e.target.value);
                            e.target.value = '';
                          }
                        }}
                        className="haulora-input w-auto rounded-full py-0.5 text-[11px]"
                      >
                        <option value="">Choose bay...</option>
                        {draftPlan.bays.map((b) => (
                          <option key={b.id} value={b.id}>
                            Bay {b.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>

      {/* Clear Confirmation */}
      <ConfirmDialog
        open={clearDialogOpen}
        onClose={() => setClearDialogOpen(false)}
        onConfirm={clearAllBays}
        title="Clear All Cargo Bays?"
        description="All loaded freight units will be returned to the staging pool for reassignment."
        confirmLabel="Clear Bays"
      />

      {/* Duplicate Modal */}
      <Modal
        open={duplicateOpen}
        onClose={() => setDuplicateOpen(false)}
        title="Duplicate Load Plan"
        description={`Clone ${draftPlan.vehiclePlate}'s bay arrangement onto another truck.`}
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDuplicateOpen(false)}
              className="haulora-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={duplicateMutation.isPending || !duplicateTargetId}
              onClick={() =>
                duplicateMutation.mutate(
                  {
                    sourceId: draftPlan.vehicleId,
                    targetId: duplicateTargetId,
                    sourcePlanId: draftPlan.id,
                  },
                  {
                    onSuccess: (cloned) => {
                      setDuplicateOpen(false);
                      setSelectedVehicleId(cloned.vehicleId);
                      addToast({
                        title: 'Load plan duplicated',
                        description: `Cloned bay layout onto ${cloned.vehiclePlate}.`,
                        variant: 'success',
                      });
                    },
                  },
                )
              }
              className="haulora-btn-primary"
            >
              {duplicateMutation.isPending ? 'Duplicating...' : 'Duplicate Plan'}
            </button>
          </>
        }
      >
        <label className="block text-xs font-semibold text-ink">
          Target Vehicle
          <select
            value={duplicateTargetId}
            onChange={(e) => setDuplicateTargetId(e.target.value)}
            className="haulora-input mt-1.5"
          >
            {vehicles
              .filter((v) => v.id !== draftPlan.vehicleId)
              .map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} — {v.make} {v.model}
                </option>
              ))}
          </select>
        </label>
      </Modal>
    </div>
  );
}
