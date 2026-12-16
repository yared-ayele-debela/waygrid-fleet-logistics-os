import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  Lock,
  Package,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Snowflake,
  Trash2,
} from 'lucide-react';
import { useAllVehicles } from '@/features/vehicles/hooks';
import {
  useDuplicateLoadPlan,
  useLoadPlanBalance,
  useMarkLoadPlanLoaded,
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
import { formatDateTime, formatWeight } from '@/lib/format';
import { cn } from '@/lib/cn';

export function LoadPlanningPage() {
  const canEditPlans = useCan('load_plans.manage');
  const addToast = useUIStore((s) => s.addToast);

  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [selectedBayId, setSelectedBayId] = useState<string | null>(null);
  const [draftPlan, setDraftPlan] = useState<LoadPlan | null>(null);
  const [dirty, setDirty] = useState(false);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [markLoadedOpen, setMarkLoadedOpen] = useState(false);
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
  const balanceQuery = useLoadPlanBalance(planQuery.data?.id, activeVehicleId);

  useEffect(() => {
    if (planQuery.data) {
      setDraftPlan(structuredClone(planQuery.data));
      setDirty(false);
    }
  }, [planQuery.data]);

  const saveMutation = useSaveLoadPlan();
  const duplicateMutation = useDuplicateLoadPlan();
  const markLoadedMutation = useMarkLoadPlanLoaded();

  const activeVehicle = vehicles.find((v) => v.id === activeVehicleId) ?? vehicles[0];
  const isLoaded = draftPlan?.status === 'loaded';
  const canModifyBays = canEditPlans && !isLoaded;

  const analysis = useMemo(() => {
    if (!draftPlan) {
      return {
        totalKg: 0,
        totalM3: 0,
        assignedUnitCount: 0,
        capacityPct: 0,
        rearKg: 0,
        frontKg: 0,
        rearPct: 50,
        frontPct: 50,
        leftKg: 0,
        rightKg: 0,
        leftPct: 50,
        rightPct: 50,
        overloadedBays: [] as string[],
        totalOverloaded: false,
        frontRearImbalanced: false,
        leftRightImbalanced: false,
      };
    }

    let rearKg = 0;
    let frontKg = 0;
    let leftKg = 0;
    let rightKg = 0;
    let totalM3 = 0;
    let assignedUnitCount = 0;
    const overloadedBays: string[] = [];

    const maxRow = draftPlan.bays.reduce((max, b) => Math.max(max, b.row), 0);
    const maxCol = draftPlan.bays.reduce((max, b) => Math.max(max, b.col), 0);
    const rows = Math.max(1, draftPlan.layout?.rows ?? maxRow + 1);
    const cols = Math.max(1, draftPlan.layout?.cols ?? maxCol + 1);
    const rowMid = (rows - 1) / 2;
    const colMid = (cols - 1) / 2;

    for (const bay of draftPlan.bays) {
      let bayKg = 0;
      for (const uid of bay.unitIds) {
        const unit = draftPlan.unitsById[uid];
        if (!unit) continue;
        assignedUnitCount += 1;
        bayKg += unit.weightKg;
        totalM3 += unit.volumeM3;
      }
      if (bayKg > bay.maxWeightKg) {
        overloadedBays.push(`${bay.label} (${formatWeight(bayKg)} / ${formatWeight(bay.maxWeightKg)})`);
      }
      if (bay.col <= colMid) rearKg += bayKg;
      else frontKg += bayKg;

      if (bay.row < rowMid) {
        leftKg += bayKg;
      } else if (bay.row > rowMid) {
        rightKg += bayKg;
      } else {
        leftKg += bayKg / 2;
        rightKg += bayKg / 2;
      }
    }

    const totalKg = rearKg + frontKg;
    const capacityPct =
      draftPlan.maxCapacityKg > 0 ? Math.round((totalKg / draftPlan.maxCapacityKg) * 100) : 0;
    const rearPct = totalKg > 0 ? Math.round((rearKg / totalKg) * 100) : 50;
    const frontPct = 100 - rearPct;
    const leftPct = totalKg > 0 ? Math.round((leftKg / totalKg) * 100) : 50;
    const rightPct = 100 - leftPct;
    const frontRearImbalanced = totalKg > 0 && (rearPct > 65 || frontPct > 65);
    const leftRightImbalanced = totalKg > 0 && (leftPct > 65 || rightPct > 65);
    const totalOverloaded = totalKg > draftPlan.maxCapacityKg;

    return {
      totalKg,
      totalM3: Number(totalM3.toFixed(1)),
      assignedUnitCount,
      capacityPct,
      rearKg,
      frontKg,
      rearPct,
      frontPct,
      leftKg,
      rightKg,
      leftPct,
      rightPct,
      overloadedBays,
      totalOverloaded,
      frontRearImbalanced,
      leftRightImbalanced,
    };
  }, [draftPlan]);

  const serverBalance = !dirty ? balanceQuery.data : undefined;

  const displayTotalKg = serverBalance ? serverBalance.totalWeightKg : analysis.totalKg;
  const displayMaxCapacityKg = serverBalance
    ? serverBalance.vehicleCapacityKg
    : (draftPlan?.maxCapacityKg ?? 0);
  const displayCapacityPct = serverBalance
    ? Math.round(serverBalance.capacityUsedPercent)
    : analysis.capacityPct;
  const displayTotalOverloaded = displayMaxCapacityKg > 0 && displayTotalKg > displayMaxCapacityKg;

  const displayRearPct = serverBalance
    ? serverBalance.frontRearBalance.rearPercent
    : analysis.rearPct;
  const displayFrontPct = serverBalance
    ? serverBalance.frontRearBalance.frontPercent
    : analysis.frontPct;
  const displayRearKg = serverBalance ? serverBalance.frontRearBalance.rearKg : analysis.rearKg;
  const displayFrontKg = serverBalance ? serverBalance.frontRearBalance.frontKg : analysis.frontKg;
  const displayFrontRearImbalanced =
    displayTotalKg > 0 && (displayRearPct > 65 || displayFrontPct > 65);

  const displayLeftPct = serverBalance
    ? serverBalance.leftRightBalance.leftPercent
    : analysis.leftPct;
  const displayRightPct = serverBalance
    ? serverBalance.leftRightBalance.rightPercent
    : analysis.rightPct;
  const displayLeftKg = serverBalance ? serverBalance.leftRightBalance.leftKg : analysis.leftKg;
  const displayRightKg = serverBalance ? serverBalance.leftRightBalance.rightKg : analysis.rightKg;
  const displayLeftRightImbalanced =
    displayTotalKg > 0 && (displayLeftPct > 65 || displayRightPct > 65);

  const activeWarnings = useMemo(() => {
    if (serverBalance) {
      return serverBalance.warnings;
    }

    const localWarnings: string[] = [];
    if (analysis.totalOverloaded && draftPlan) {
      localWarnings.push(
        `Gross payload (${formatWeight(analysis.totalKg)}) exceeds vehicle legal limit (${formatWeight(draftPlan.maxCapacityKg)}).`,
      );
    }
    if (analysis.overloadedBays.length > 0) {
      localWarnings.push(`Overloaded bay(s): ${analysis.overloadedBays.join(', ')}.`);
    }
    if (analysis.leftRightImbalanced) {
      localWarnings.push(
        `Lateral imbalance detected (${analysis.leftPct}% Left / ${analysis.rightPct}% Right). Redistribute units within 35–65% range.`,
      );
    }
    if (analysis.frontRearImbalanced) {
      localWarnings.push(
        `Axle weight imbalance detected (${analysis.rearPct}% Rear / ${analysis.frontPct}% Front). Redistribute units within 35–65% range.`,
      );
    }
    return localWarnings;
  }, [serverBalance, analysis, draftPlan]);

  const moveUnitToBay = (unitId: string, bayId: string) => {
    if (!draftPlan || !canModifyBays) return;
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
    if (!draftPlan || !canModifyBays) return;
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
    if (!draftPlan || !canModifyBays) return;
    const next = structuredClone(draftPlan);
    for (const b of next.bays) b.unitIds = [];
    for (const u of Object.values(next.unitsById)) u.bayId = null;
    next.unassignedUnits = Object.values(next.unitsById);
    setDraftPlan(next);
    setDirty(true);
    setClearDialogOpen(false);
    addToast({ title: 'All bays cleared', description: 'Units returned to staging pool.', variant: 'info' });
  };

  const handleConfirmMarkLoaded = async () => {
    if (!draftPlan || isLoaded) return;

    try {
      let planToMark = draftPlan;
      if (dirty) {
        planToMark = await saveMutation.mutateAsync(draftPlan);
        setDraftPlan(structuredClone(planToMark));
        setDirty(false);
      }

      const updated = await markLoadedMutation.mutateAsync({
        planId: planToMark.id,
        vehicleId: planToMark.vehicleId,
      });

      setDraftPlan(structuredClone(updated));
      setDirty(false);
      setMarkLoadedOpen(false);
      addToast({
        title: 'Load plan marked as loaded',
        description: `${updated.vehiclePlate} is now locked with ${analysis.assignedUnitCount} loaded freight unit${analysis.assignedUnitCount === 1 ? '' : 's'}.`,
        variant: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Unable to mark load plan as loaded',
        description:
          err instanceof Error ? err.message : 'Unable to mark load plan as loaded.',
        variant: 'error',
      });
    }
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

  const hasWarnings = activeWarnings.length > 0;
  const isActionBusy = saveMutation.isPending || markLoadedMutation.isPending;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Load Planning</h1>
            <StatusBadge
              status={draftPlan.status}
              label={isLoaded ? 'Loaded' : 'Planning'}
            />
            {dirty && <StatusBadge label="Unsaved Changes" variant="warning" />}
          </div>
          <p className="mt-1 text-sm text-muted">
            Drag &amp; drop freight units into trailer bays, monitor axle &amp; lateral weight distribution, and lock loads when ready.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Choose truck for load planning"
            value={activeVehicleId}
            onChange={(e) => {
              setSelectedVehicleId(e.target.value);
              setSelectedBayId(null);
              setDirty(false);
            }}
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
                disabled={isLoaded || isActionBusy || analysis.assignedUnitCount === 0}
                onClick={() => setClearDialogOpen(true)}
                title={isLoaded ? 'Loaded plans are locked and cannot be cleared.' : undefined}
                className="haulora-btn-secondary py-2 text-xs"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                Clear
              </button>
              <button
                type="button"
                disabled={isLoaded || isActionBusy}
                title={isLoaded ? 'Loaded plans are locked.' : undefined}
                onClick={() =>
                  saveMutation.mutate(draftPlan, {
                    onSuccess: (saved) => {
                      setDraftPlan(structuredClone(saved));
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
              <button
                type="button"
                disabled={isLoaded || isActionBusy || analysis.assignedUnitCount === 0}
                title={
                  isLoaded
                    ? 'This load plan has already been marked as loaded.'
                    : analysis.assignedUnitCount === 0
                      ? 'Assign at least one freight unit before marking loaded.'
                      : 'Lock bay assignments and mark truck & freight as loaded'
                }
                onClick={() => setMarkLoadedOpen(true)}
                className="haulora-btn-lime py-2 text-xs"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {isLoaded
                  ? 'Loaded'
                  : markLoadedMutation.isPending
                    ? 'Marking...'
                    : 'Mark Loaded'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Loaded Plan Lock Notice */}
      {isLoaded && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-lime-300/80 bg-lime-50/90 px-4 py-3 text-xs text-lime-950 dark:border-lime-800/70 dark:bg-lime-950/30 dark:text-lime-200">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 shrink-0 text-lime-700 dark:text-lime-400" />
            <div>
              <span className="font-bold">Load Plan Locked (Marked Loaded)</span>
              {draftPlan.loadedAt && (
                <span className="ml-2 text-lime-800/80 dark:text-lime-300/80">
                  • {formatDateTime(draftPlan.loadedAt)}
                </span>
              )}
              <p className="mt-0.5 text-[11px] text-lime-900/80 dark:text-lime-300/80">
                Bay assignments cannot be modified after loading. Use <strong>Duplicate</strong> to spin up a new editable plan for another truck.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Overload, Axle & Lateral Balance Warnings Banner */}
      {hasWarnings && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              Load Safety &amp; Balance Warnings Detected
            </div>
            <StatusBadge
              label={serverBalance ? 'Server Balance Check' : 'Live Draft Preview'}
              variant={serverBalance ? 'danger' : 'warning'}
              dot={false}
            />
          </div>
          <ul className="space-y-1">
            {activeWarnings.map((warning) => (
              <li key={warning}>• {warning}</li>
            ))}
          </ul>
          {dirty && (
            <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80">
              Save plan to re-run server-side left/right &amp; front/rear balance verification.
            </p>
          )}
        </div>
      )}

      {/* Live Capacity & Backend Weight-Balance Meters */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="haulora-card p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-muted">Payload Capacity</span>
            <span className="font-bold text-ink">
              {formatWeight(displayTotalKg)} / {formatWeight(displayMaxCapacityKg)} ({displayCapacityPct}%)
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className={cn(
                'h-full rounded-full transition-all',
                displayTotalOverloaded
                  ? 'bg-rose-500'
                  : displayCapacityPct >= 85
                    ? 'bg-amber-400'
                    : 'bg-lime-400',
              )}
              style={{ width: `${Math.min(100, displayCapacityPct)}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-medium text-muted">
            <span>{analysis.assignedUnitCount} unit{analysis.assignedUnitCount === 1 ? '' : 's'} assigned</span>
            <span>{displayTotalOverloaded ? 'Over capacity' : 'Within limit'}</span>
          </div>
        </div>

        <div className="haulora-card p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-muted">
              <Scale className="h-3.5 w-3.5 text-brand-600" />
              Front / Rear Axle
            </span>
            <StatusBadge
              label={displayFrontRearImbalanced ? 'Imbalanced' : 'Balanced'}
              variant={displayFrontRearImbalanced ? 'danger' : 'success'}
            />
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className={cn(
                'transition-all',
                displayFrontRearImbalanced ? 'bg-rose-500' : 'bg-brand-600',
              )}
              style={{ width: `${displayRearPct}%` }}
            />
            <div
              className={cn(
                'transition-all',
                displayFrontRearImbalanced ? 'bg-amber-400' : 'bg-lime-400',
              )}
              style={{ width: `${displayFrontPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-medium text-muted">
            <span>Rear: {displayRearPct}% ({formatWeight(displayRearKg)})</span>
            <span>Front: {displayFrontPct}% ({formatWeight(displayFrontKg)})</span>
          </div>
        </div>

        <div className="haulora-card p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-muted">
              <ArrowLeftRight className="h-3.5 w-3.5 text-brand-600" />
              Left / Right Lateral
            </span>
            {balanceQuery.isFetching && !dirty ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted">
                <RefreshCw className="h-3 w-3 animate-spin" />
                Checking
              </span>
            ) : (
              <StatusBadge
                label={displayLeftRightImbalanced ? 'Imbalanced' : 'Balanced'}
                variant={displayLeftRightImbalanced ? 'danger' : 'success'}
              />
            )}
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-subtle">
            <div
              className={cn(
                'transition-all',
                displayLeftRightImbalanced ? 'bg-rose-500' : 'bg-sky-500',
              )}
              style={{ width: `${displayLeftPct}%` }}
            />
            <div
              className={cn(
                'transition-all',
                displayLeftRightImbalanced ? 'bg-amber-400' : 'bg-brand-500',
              )}
              style={{ width: `${displayRightPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-muted">
            <span>Left: {displayLeftPct}% ({formatWeight(displayLeftKg)})</span>
            <span>Right: {displayRightPct}% ({formatWeight(displayRightKg)})</span>
          </div>
          <div className="flex items-center justify-between text-[10px] text-muted/80">
            <span>
              {dirty
                ? 'Draft preview — save to sync server'
                : balanceQuery.isError
                  ? 'Server balance unavailable'
                  : serverBalance
                    ? serverBalance.isBalanced
                      ? 'Server balance verified'
                      : `${serverBalance.warnings.length} server warning${serverBalance.warnings.length === 1 ? '' : 's'}`
                    : 'Syncing with server...'}
            </span>
            {balanceQuery.isError && !dirty && (
              <button
                type="button"
                onClick={() => void balanceQuery.refetch()}
                className="font-semibold text-brand-600 hover:underline"
              >
                Retry
              </button>
            )}
          </div>
        </div>

        <div className="haulora-card p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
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
          <div className="flex justify-between text-[11px] font-medium text-muted">
            <span>
              {Math.min(100, Math.round((analysis.totalM3 / (activeVehicle?.volumeM3 ?? 88)) * 100))}% cubic fill
            </span>
            <span>{draftPlan.unassignedUnits.length} in staging</span>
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
            layoutName={draftPlan.layout?.name}
            layoutRows={draftPlan.layout?.rows}
            layoutCols={draftPlan.layout?.cols}
            bays={draftPlan.bays}
            unitsById={draftPlan.unitsById}
            selectedBayId={selectedBayId}
            onSelectBay={setSelectedBayId}
            onDropUnitToBay={moveUnitToBay}
            onRemoveUnitFromBay={removeUnitFromBay}
            interactive={canModifyBays}
          />
          <p className="text-xs text-muted">
            {isLoaded
              ? 'This load plan is marked as loaded and locked against bay edits.'
              : 'Tip: Drag units from the Staging Pool into any bay, drag between bays to rebalance weight, or double-click a loaded chip to return it to staging.'}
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
            {dirty && !isLoaded && (
              <button
                type="button"
                onClick={() => {
                  if (planQuery.data) {
                    setDraftPlan(structuredClone(planQuery.data));
                    setDirty(false);
                  }
                }}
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
                  draggable={canModifyBays}
                  onDragStart={(e) => {
                    if (!canModifyBays) return;
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', unit.id);
                  }}
                  className={cn(
                    'rounded-2xl border border-border bg-subtle/50 p-3 transition-all',
                    canModifyBays
                      ? 'hover:border-brand-400 cursor-grab active:cursor-grabbing'
                      : 'opacity-75',
                  )}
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

                  {canModifyBays && (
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

      {/* Mark Loaded Confirmation Modal */}
      <Modal
        open={markLoadedOpen}
        onClose={() => {
          if (!isActionBusy) setMarkLoadedOpen(false);
        }}
        title="Mark Load Plan as Loaded?"
        description={`Confirm final loading for ${draftPlan.name}.`}
        size="sm"
        footer={
          <>
            <button
              type="button"
              disabled={isActionBusy}
              onClick={() => setMarkLoadedOpen(false)}
              className="haulora-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isActionBusy}
              onClick={() => void handleConfirmMarkLoaded()}
              className="haulora-btn-lime"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saveMutation.isPending
                ? 'Saving Plan...'
                : markLoadedMutation.isPending
                  ? 'Marking Loaded...'
                  : 'Confirm Mark Loaded'}
            </button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-muted">
          <p className="leading-relaxed">
            This will mark <strong className="text-ink">{analysis.assignedUnitCount}</strong>{' '}
            freight unit{analysis.assignedUnitCount === 1 ? '' : 's'} (
            <strong className="text-ink">{formatWeight(displayTotalKg)}</strong>) as loaded, set{' '}
            <strong className="text-ink">{draftPlan.vehiclePlate}</strong> and any linked shipment
            to <strong className="text-ink">Loading</strong>, and lock bay assignments against
            further edits.
          </p>

          {dirty && (
            <div className="rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
              You have unsaved bay edits. They will be saved automatically before marking this plan
              as loaded.
            </div>
          )}

          {hasWarnings && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                Active Balance / Weight Warnings
              </p>
              <ul className="space-y-0.5 text-[11px]">
                {activeWarnings.map((warning) => (
                  <li key={warning}>• {warning}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>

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
