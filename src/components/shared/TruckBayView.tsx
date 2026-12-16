import { useState } from 'react';
import { AlertTriangle, Package, Snowflake } from 'lucide-react';
import type { FreightUnit, TruckBay } from '@/types';
import { cn } from '@/lib/cn';
import { formatWeight } from '@/lib/format';

export interface TruckBayViewProps {
  vehiclePlate: string;
  vehicleModel?: string;
  layoutName?: string;
  layoutRows?: number;
  layoutCols?: number;
  bays: TruckBay[];
  unitsById: Record<string, FreightUnit>;
  selectedBayId?: string | null;
  onSelectBay?: (bayId: string) => void;
  onDropUnitToBay?: (unitId: string, bayId: string) => void;
  onRemoveUnitFromBay?: (unitId: string, bayId: string) => void;
  interactive?: boolean;
  className?: string;
}

export function TruckBayView({
  vehiclePlate,
  vehicleModel = 'Volvo FH16 Aero • 13.6m Curtain-Sider',
  layoutName,
  layoutRows,
  layoutCols,
  bays,
  unitsById,
  selectedBayId,
  onSelectBay,
  onDropUnitToBay,
  onRemoveUnitFromBay,
  interactive = true,
  className,
}: TruckBayViewProps) {
  const [dragOverBayId, setDragOverBayId] = useState<string | null>(null);

  const baysByRow = new Map<number, TruckBay[]>();
  let maxRowIndex = -1;
  let maxColIndex = -1;
  for (const bay of bays) {
    if (bay.row > maxRowIndex) maxRowIndex = bay.row;
    if (bay.col > maxColIndex) maxColIndex = bay.col;
    const list = baysByRow.get(bay.row);
    if (list) list.push(bay);
    else baysByRow.set(bay.row, [bay]);
  }

  const rowCount = Math.max(layoutRows ?? 0, maxRowIndex + 1, 1);
  const colCount = Math.max(layoutCols ?? 0, maxColIndex + 1, 1);

  const bayRows = Array.from({ length: rowCount }, (_, rowIdx) =>
    (baysByRow.get(rowIdx) ?? []).sort((a, b) => a.col - b.col),
  ).filter((rowBays) => rowBays.length > 0);

  const isCompactMultiRow = bayRows.length >= 3;

  const totalWeight = bays.reduce((sum, bay) => {
    const bayKg = bay.unitIds.reduce((s, id) => s + (unitsById[id]?.weightKg ?? 0), 0);
    return sum + bayKg;
  }, 0);
  const totalMaxWeight = bays.reduce((sum, bay) => sum + bay.maxWeightKg, 0);
  const fillPct = totalMaxWeight > 0 ? Math.round((totalWeight / totalMaxWeight) * 100) : 0;

  const renderBay = (bay: TruckBay) => {
    const units = bay.unitIds
      .map((id) => unitsById[id])
      .filter((u): u is FreightUnit => Boolean(u));
    const currentKg = units.reduce((sum, u) => sum + u.weightKg, 0);
    const pct = bay.maxWeightKg > 0 ? Math.round((currentKg / bay.maxWeightKg) * 100) : 0;
    const isOverloaded = currentKg > bay.maxWeightKg;
    const isNearLimit = !isOverloaded && pct >= 85;
    const isSelected = selectedBayId === bay.id;
    const isDragOver = dragOverBayId === bay.id;

    return (
      <div
        key={bay.id}
        role="button"
        tabIndex={0}
        aria-label={`Bay ${bay.label}, ${pct}% full, ${currentKg} of ${bay.maxWeightKg} kg`}
        onClick={() => onSelectBay?.(bay.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectBay?.(bay.id);
          }
        }}
        onDragOver={(e) => {
          if (!interactive || !onDropUnitToBay) return;
          e.preventDefault();
          setDragOverBayId(bay.id);
        }}
        onDragLeave={() => {
          if (dragOverBayId === bay.id) setDragOverBayId(null);
        }}
        onDrop={(e) => {
          if (!interactive || !onDropUnitToBay) return;
          e.preventDefault();
          setDragOverBayId(null);
          const unitId = e.dataTransfer.getData('text/plain');
          if (unitId) {
            onDropUnitToBay(unitId, bay.id);
          }
        }}
        className={cn(
          'group relative flex flex-col justify-between rounded-xl border-2 p-2.5 transition-all select-none cursor-pointer',
          isCompactMultiRow ? 'min-h-[76px]' : 'min-h-[84px]',
          isOverloaded
            ? 'border-rose-500 bg-rose-50/90 dark:bg-rose-950/40'
            : isDragOver
              ? 'border-brand-600 bg-brand-100/80 ring-2 ring-brand-400/50 dark:bg-brand-950/60'
              : isSelected
                ? 'border-brand-600 bg-brand-50/90 shadow-pill dark:bg-brand-950/50'
                : units.length > 0
                  ? 'border-brand-200 bg-white dark:border-brand-800/70 dark:bg-slate-900/90 hover:border-brand-400'
                  : 'border-dashed border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/40 hover:border-brand-400',
        )}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-bold tracking-wide text-ink">{bay.label}</span>
          <span
            className={cn(
              'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
              isOverloaded
                ? 'bg-rose-600 text-white'
                : isNearLimit
                  ? 'bg-amber-200 text-amber-900 dark:bg-amber-900/70 dark:text-amber-200'
                  : units.length > 0
                    ? 'bg-lime-200 text-lime-900 dark:bg-lime-900/60 dark:text-lime-200'
                    : 'bg-slate-200/70 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
            )}
          >
            {pct}%
          </span>
        </div>

        {/* Unit chips inside bay */}
        <div className="my-1.5 flex flex-wrap gap-1">
          {units.length === 0 ? (
            <span className="text-[10px] text-muted">Drop freight</span>
          ) : (
            units.map((unit) => (
              <span
                key={unit.id}
                draggable={interactive}
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.setData('text/plain', unit.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onRemoveUnitFromBay?.(unit.id, bay.id);
                }}
                title={`${unit.code} • ${unit.name} (${unit.weightKg} kg) — Double-click to unload`}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm"
                style={{ backgroundColor: unit.color }}
              >
                {unit.temperatureControlled ? (
                  <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
                ) : (
                  <Package className="h-2.5 w-2.5" aria-hidden="true" />
                )}
                {unit.code}
              </span>
            ))
          )}
        </div>

        {/* Weight mini bar */}
        <div className="space-y-0.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-300',
                isOverloaded
                  ? 'bg-rose-500'
                  : isNearLimit
                    ? 'bg-amber-400'
                    : 'bg-lime-400',
              )}
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-muted">
            <span>{formatWeight(currentKg)}</span>
            {isOverloaded && (
              <AlertTriangle className="h-3 w-3 text-rose-600" aria-label="Bay overloaded" />
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={cn('haulora-card p-5', className)}>
      {/* Header Row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-800 dark:bg-brand-950 dark:text-brand-300">
              {vehiclePlate}
            </span>
            <h3 className="text-sm font-semibold text-ink">{vehicleModel}</h3>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            {layoutName ? `${layoutName} • ` : `${bayRows.length}×${colCount} Bay Grid • `}
            {formatWeight(totalWeight)} / {formatWeight(totalMaxWeight)} ({fillPct}%)
          </p>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-medium text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-lime-400" />
            Optimal
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            &gt;85%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Overload
          </span>
        </div>
      </div>

      {/* Side-View Semi-Truck Graphic + Bay Grid */}
      <div className="scrollbar-thin overflow-x-auto pb-2">
        <div className="min-w-[680px]">
          <div className="flex items-end gap-2">
            {/* Trailer Cargo Box */}
            <div className="relative flex-1 rounded-2xl border-2 border-slate-300 bg-gradient-to-b from-slate-100 to-slate-50 p-3 shadow-inner dark:border-slate-700 dark:from-slate-800/80 dark:to-slate-900/90">
              {/* Roof trim */}
              <div className="mb-2 flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                <span>Rear Doors (Tail)</span>
                <span>
                  {bayRows.length === 2
                    ? 'Upper & Lower Cargo Bays'
                    : `${bayRows.length}×${colCount} Cargo Bay Grid (${bays.length} Bays)`}
                </span>
                <span>Bulkhead (Front)</span>
              </div>

              <div className="space-y-2">
                {bayRows.map((rowBays, rowIdx) => (
                  <div
                    key={rowIdx}
                    className="grid gap-2"
                    style={{
                      gridTemplateColumns: `repeat(${Math.max(rowBays.length, colCount, 1)}, minmax(0, 1fr))`,
                    }}
                  >
                    {rowBays.map(renderBay)}
                  </div>
                ))}
              </div>
            </div>

            {/* Fifth-Wheel Hitch + Semi-Truck Cab SVG */}
            <div className="relative w-36 shrink-0 pb-1">
              <svg
                viewBox="0 0 150 175"
                className="h-44 w-full drop-shadow-sm"
                aria-hidden="true"
              >
                {/* Hitch coupler */}
                <rect x="0" y="122" width="22" height="12" rx="3" className="fill-slate-400 dark:fill-slate-600" />
                {/* Cab body */}
                <path
                  d="M16 42 C16 32 24 24 34 24 L86 24 C98 24 108 32 114 44 L134 86 C138 94 140 102 140 112 L140 138 C140 144 135 148 129 148 L16 148 Z"
                  className="fill-brand-600 dark:fill-brand-700"
                />
                {/* Cab aerodynamic roof fairing */}
                <path
                  d="M20 24 C45 6 78 10 96 24 Z"
                  className="fill-brand-500 dark:fill-brand-600"
                />
                {/* Windshield */}
                <path
                  d="M78 40 L103 40 L122 82 L78 82 Z"
                  className="fill-slate-900/85 dark:fill-slate-950"
                />
                {/* Side window */}
                <rect x="34" y="40" width="36" height="42" rx="6" className="fill-slate-900/75" />
                {/* Lime accent stripe */}
                <rect x="20" y="96" width="116" height="9" rx="4.5" className="fill-lime-400" />
                {/* Headlight */}
                <rect x="128" y="114" width="10" height="14" rx="4" className="fill-amber-200" />
                {/* Grille lines */}
                <rect x="116" y="116" width="8" height="3" rx="1.5" className="fill-brand-950/60" />
                <rect x="116" y="123" width="8" height="3" rx="1.5" className="fill-brand-950/60" />
              </svg>
            </div>
          </div>

          {/* Chassis & Dual Wheels Row */}
          <div className="relative -mt-3 flex items-center justify-between px-8">
            <div className="flex items-center gap-3">
              {[0, 1, 2].map((wheel) => (
                <div
                  key={wheel}
                  className="flex h-11 w-11 items-center justify-center rounded-full border-[5px] border-slate-800 bg-slate-300 shadow dark:border-slate-950 dark:bg-slate-600"
                >
                  <div className="h-3.5 w-3.5 rounded-full bg-slate-600 dark:bg-slate-300" />
                </div>
              ))}
            </div>
            <div className="h-2.5 flex-1 mx-6 rounded-full bg-slate-700/80 dark:bg-slate-700" />
            <div className="flex items-center gap-8 pr-4">
              {[0, 1].map((wheel) => (
                <div
                  key={wheel}
                  className="flex h-11 w-11 items-center justify-center rounded-full border-[5px] border-slate-800 bg-slate-300 shadow dark:border-slate-950 dark:bg-slate-600"
                >
                  <div className="h-3.5 w-3.5 rounded-full bg-slate-600 dark:bg-slate-300" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
