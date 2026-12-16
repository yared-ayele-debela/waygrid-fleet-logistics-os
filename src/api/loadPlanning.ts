import type { FreightUnit, LoadPlan, LoadPlanBalance, LoadPlanStatus, TruckBay } from '@/types';
import type {
  ApiFreightUnit,
  ApiGanttBar,
  ApiLoadPlan,
  ApiLoadPlanBalance,
  ApiVehicleBaysResponse,
} from '@/types/api';
import {
  apiClient,
  mockRequest,
  toCamelCaseDeep,
  USE_MOCKS,
  type LaravelEnvelope,
} from './client';
import { ApiError } from './errors';
import { mockDb } from './mockDb';
import { mapApiFreightUnit } from './shipments';

const mockPlanStore = new Map<string, LoadPlan>();

function createMockPlan(vehicleId: string): LoadPlan {
  const vehicle = mockDb.vehicles.find((v) => v.id === vehicleId) ?? mockDb.vehicles[0];
  const perBayUpper = Math.round((vehicle.capacityKg * 0.42) / 6);
  const perBayLower = Math.round((vehicle.capacityKg * 0.58) / 6);
  const bays: TruckBay[] = [
    ...Array.from({ length: 6 }, (_, col) => ({
      id: `bay-u${col + 1}`,
      label: `U${col + 1}`,
      row: 0 as const,
      col,
      maxWeightKg: perBayUpper,
      maxVolumeM3: 7,
      unitIds: [] as string[],
    })),
    ...Array.from({ length: 6 }, (_, col) => ({
      id: `bay-l${col + 1}`,
      label: `L${col + 1}`,
      row: 1 as const,
      col,
      maxWeightKg: perBayLower,
      maxVolumeM3: 8,
      unitIds: [] as string[],
    })),
  ];

  const related = mockDb.shipments.filter((s) => s.vehicleId === vehicle.id);
  const sourceUnits = (related.length > 0 ? related : mockDb.shipments.slice(0, 3))
    .flatMap((s) => s.freightUnits)
    .slice(0, 10)
    .map((u) => ({ ...u }));

  const unitsById: Record<string, FreightUnit> = {};
  sourceUnits.forEach((u) => {
    unitsById[u.id] = u;
  });

  const targetIndices = [6, 7, 8, 0, 2];
  for (let i = 0; i < Math.min(5, sourceUnits.length); i++) {
    const bay = bays[targetIndices[i]];
    bay.unitIds.push(sourceUnits[i].id);
    sourceUnits[i].bayId = bay.id;
  }

  const assigned = new Set(bays.flatMap((b) => b.unitIds));
  return {
    id: `plan-${vehicle.id}`,
    name: `${vehicle.plate} — Active Bay Plan`,
    vehicleId: vehicle.id,
    vehiclePlate: vehicle.plate,
    status: 'planning',
    loadedAt: null,
    layout: {
      id: 'mock-2x6',
      name: 'Dual-Deck 12-Bay (U1–L6)',
      rows: 2,
      cols: 6,
    },
    maxCapacityKg: vehicle.capacityKg,
    bays,
    unassignedUnits: sourceUnits.filter((u) => !assigned.has(u.id)),
    unitsById,
    updatedAt: new Date().toISOString(),
  };
}

function computeMockBalance(plan: LoadPlan): LoadPlanBalance {
  let totalWeight = 0;
  let leftWeight = 0;
  let rightWeight = 0;
  let frontWeight = 0;
  let rearWeight = 0;
  const warnings: string[] = [];

  const maxRow = plan.bays.reduce((max, b) => Math.max(max, b.row), 0);
  const maxCol = plan.bays.reduce((max, b) => Math.max(max, b.col), 0);
  const rows = Math.max(1, plan.layout?.rows ?? maxRow + 1);
  const cols = Math.max(1, plan.layout?.cols ?? maxCol + 1);
  // Matches LoadPlanningService::getBalance() (1-based (rows + 1) / 2 -> 0-based (rows - 1) / 2)
  const rowMid = (rows - 1) / 2;
  const colMid = (cols - 1) / 2;

  for (const bay of plan.bays) {
    let bayKg = 0;
    for (const uid of bay.unitIds) {
      const unit = plan.unitsById[uid];
      if (!unit) continue;
      bayKg += unit.weightKg;
    }
    if (bayKg === 0) continue;

    totalWeight += bayKg;
    if (bay.row < rowMid) {
      leftWeight += bayKg;
    } else if (bay.row > rowMid) {
      rightWeight += bayKg;
    } else {
      leftWeight += bayKg / 2;
      rightWeight += bayKg / 2;
    }

    if (bay.col <= colMid) rearWeight += bayKg;
    else frontWeight += bayKg;

    if (bayKg > bay.maxWeightKg) {
      warnings.push(`Bay ${bay.label} exceeds max weight (${bayKg} kg / ${bay.maxWeightKg} kg).`);
    }
  }

  const capacityKg = plan.maxCapacityKg;
  const capacityUsedPercent =
    capacityKg > 0 ? Number(((totalWeight / capacityKg) * 100).toFixed(1)) : 0;

  const leftPercent = totalWeight > 0 ? Number(((leftWeight / totalWeight) * 100).toFixed(1)) : 50;
  const rightPercent = Number((100 - leftPercent).toFixed(1));
  const rearPercent = totalWeight > 0 ? Number(((rearWeight / totalWeight) * 100).toFixed(1)) : 50;
  const frontPercent = Number((100 - rearPercent).toFixed(1));

  if (totalWeight > capacityKg) {
    warnings.push(`Total load (${totalWeight} kg) exceeds vehicle capacity (${capacityKg} kg).`);
  }
  if (totalWeight > 0 && (leftPercent > 65 || rightPercent > 65)) {
    warnings.push(`Lateral imbalance detected (${leftPercent}% Left / ${rightPercent}% Right).`);
  }
  if (totalWeight > 0 && (frontPercent > 65 || rearPercent > 65)) {
    warnings.push(`Axle weight imbalance detected (${rearPercent}% Rear / ${frontPercent}% Front).`);
  }

  return {
    loadPlanId: plan.id,
    publicId: plan.id,
    code: plan.name,
    totalWeightKg: Number(totalWeight.toFixed(2)),
    vehicleCapacityKg: capacityKg,
    capacityUsedPercent,
    leftRightBalance: {
      leftKg: Number(leftWeight.toFixed(2)),
      rightKg: Number(rightWeight.toFixed(2)),
      leftPercent,
      rightPercent,
    },
    frontRearBalance: {
      frontKg: Number(frontWeight.toFixed(2)),
      rearKg: Number(rearWeight.toFixed(2)),
      frontPercent,
      rearPercent,
    },
    isBalanced: warnings.length === 0,
    warnings,
  };
}

function ensureMockPlan(vehicleId: string): LoadPlan {
  if (!mockPlanStore.has(vehicleId)) {
    mockPlanStore.set(vehicleId, createMockPlan(vehicleId));
  }
  return mockPlanStore.get(vehicleId)!;
}

export const loadPlanningApi = {
  /** GET /api/v1/vehicles/:id/bays + /api/v1/freight-units?filter[unassigned]=true */
  getPlanByVehicle: async (vehicleId: string): Promise<LoadPlan> => {
    if (USE_MOCKS) {
      return mockRequest(() => ensureMockPlan(vehicleId));
    }

    const [baysRes, stagingRes] = await Promise.all([
      apiClient.get<LaravelEnvelope<unknown>>(`/vehicles/${vehicleId}/bays`),
      apiClient.get<LaravelEnvelope<unknown[]>>('/freight-units', {
        params: { 'filter[unassigned]': 'true', per_page: 25 },
      }),
    ]);

    const baysData = toCamelCaseDeep<ApiVehicleBaysResponse>(baysRes.data.data);
    const stagingRaw = toCamelCaseDeep<ApiFreightUnit[]>(stagingRes.data.data ?? []);

    // Ensure the vehicle has an active load plan ID if none exists yet
    let planId = baysData.activeLoadPlanId ? String(baysData.activeLoadPlanId) : '';
    let planCode = baysData.activeLoadPlanCode ?? `${baysData.vehicle.plate}-PLAN`;
    let planStatus: LoadPlanStatus = baysData.activeLoadPlanStatus ?? 'planning';
    let planLoadedAt: string | null = baysData.activeLoadPlanLoadedAt ?? null;

    if (!planId) {
      try {
        const created = await apiClient.post<LaravelEnvelope<unknown>>('/load-plans', {
          vehicle_id: baysData.vehicle.id,
        });
        const lp = toCamelCaseDeep<ApiLoadPlan>(created.data.data);
        planId = String(lp.id);
        planCode = lp.code;
        planStatus = lp.status ?? 'planning';
        planLoadedAt = lp.loadedAt ?? null;
      } catch {
        planId = `plan-${vehicleId}`;
      }
    }

    const unitsById: Record<string, FreightUnit> = {};
    const bays: TruckBay[] = baysData.bays.map((b) => {
      const unitIds: string[] = [];
      if (b.assignment) {
        const uid = String(b.assignment.freightUnitId);
        unitIds.push(uid);
        unitsById[uid] = {
          id: uid,
          code: b.assignment.reference ?? `FU-${uid}`,
          name: b.assignment.description ?? 'Loaded Freight Unit',
          category: 'Pallet',
          weightKg: b.assignment.weightKg ?? b.weightKg,
          volumeM3: Number(((b.assignment.pallets ?? 1) * 1.8).toFixed(1)),
          dimensionsCm: '120x80x140',
          fragile: false,
          temperatureControlled: false,
          priority: (b.assignment.priority as FreightUnit['priority']) ?? 'standard',
          bayId: String(b.id),
          color: '#7C3AED',
        };
      }

      return {
        id: String(b.id),
        label: b.code,
        row: Math.max(0, b.row - 1),
        col: Math.max(0, b.col - 1),
        maxWeightKg: b.maxWeightKg,
        maxVolumeM3: 7,
        unitIds,
      };
    });

    const unassignedUnits: FreightUnit[] = [];
    stagingRaw.forEach((rawUnit, idx) => {
      const mapped = mapApiFreightUnit(rawUnit, idx);
      if (!unitsById[mapped.id]) {
        unitsById[mapped.id] = mapped;
        unassignedUnits.push(mapped);
      }
    });

    return {
      id: planId,
      name: `${baysData.vehicle.plate} — ${planCode}`,
      vehicleId: String(baysData.vehicle.id),
      vehiclePlate: baysData.vehicle.plate,
      status: planStatus,
      loadedAt: planLoadedAt,
      layout: baysData.layout
        ? {
            id: String(baysData.layout.id),
            name: baysData.layout.name,
            rows: baysData.layout.rows,
            cols: baysData.layout.cols,
          }
        : null,
      maxCapacityKg: baysData.vehicle.capacityKg,
      bays,
      unassignedUnits,
      unitsById,
      updatedAt: new Date().toISOString(),
    };
  },

  /** POST /api/v1/load-plans/:id/assignments */
  assignUnitToBay: async (
    planId: string,
    vehicleId: string,
    freightUnitId: string,
    bayId: string,
  ): Promise<LoadPlan> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const plan = ensureMockPlan(vehicleId);
        for (const b of plan.bays) b.unitIds = b.unitIds.filter((id) => id !== freightUnitId);
        const target = plan.bays.find((b) => b.id === bayId);
        if (target) target.unitIds.push(freightUnitId);
        if (plan.unitsById[freightUnitId]) plan.unitsById[freightUnitId].bayId = bayId;
        const loaded = new Set(plan.bays.flatMap((b) => b.unitIds));
        plan.unassignedUnits = Object.values(plan.unitsById).filter((u) => !loaded.has(u.id));
        return plan;
      });
    }

    await apiClient.post(`/load-plans/${planId}/assignments`, {
      freight_unit_id: Number(freightUnitId),
      bay_id: Number(bayId),
    });

    return loadPlanningApi.getPlanByVehicle(vehicleId);
  },

  /** POST /api/v1/load-plans/:id/clear */
  clearPlan: async (planId: string, vehicleId: string): Promise<LoadPlan> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const plan = ensureMockPlan(vehicleId);
        for (const b of plan.bays) b.unitIds = [];
        for (const u of Object.values(plan.unitsById)) u.bayId = null;
        plan.unassignedUnits = Object.values(plan.unitsById);
        return plan;
      });
    }

    await apiClient.post(`/load-plans/${planId}/clear`);
    return loadPlanningApi.getPlanByVehicle(vehicleId);
  },

  /** Persist full plan (clear + re-assign when saving bulk edits in LoadPlanningPage) */
  savePlan: async (plan: LoadPlan): Promise<LoadPlan> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const saved = { ...plan, updatedAt: new Date().toISOString() };
        mockPlanStore.set(plan.vehicleId, saved);
        return saved;
      });
    }

    await apiClient.post(`/load-plans/${plan.id}/clear`);
    let seq = 1;
    for (const bay of plan.bays) {
      for (const unitId of bay.unitIds) {
        await apiClient.post(`/load-plans/${plan.id}/assignments`, {
          freight_unit_id: Number(unitId),
          bay_id: Number(bay.id),
          sequence: seq++,
        });
      }
    }
    return loadPlanningApi.getPlanByVehicle(plan.vehicleId);
  },

  /** POST /api/v1/load-plans/:id/duplicate */
  duplicatePlanToVehicle: async (
    sourceVehicleId: string,
    targetVehicleId: string,
    sourcePlanId?: string,
  ): Promise<LoadPlan> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const source = ensureMockPlan(sourceVehicleId);
        const targetVehicle = mockDb.vehicles.find((v) => v.id === targetVehicleId);
        if (!targetVehicle) throw new ApiError('Target vehicle not found.', 404, 'NOT_FOUND');
        const cloned: LoadPlan = {
          ...structuredClone(source),
          id: `plan-${targetVehicle.id}`,
          name: `${targetVehicle.plate} — Cloned from ${source.vehiclePlate}`,
          vehicleId: targetVehicle.id,
          vehiclePlate: targetVehicle.plate,
          status: 'planning',
          loadedAt: null,
          maxCapacityKg: targetVehicle.capacityKg,
          updatedAt: new Date().toISOString(),
        };
        mockPlanStore.set(targetVehicle.id, cloned);
        return cloned;
      });
    }

    const planId = sourcePlanId ?? (await loadPlanningApi.getPlanByVehicle(sourceVehicleId)).id;
    await apiClient.post(`/load-plans/${planId}/duplicate`, {
      vehicle_id: Number(targetVehicleId),
    });
    return loadPlanningApi.getPlanByVehicle(targetVehicleId);
  },

  /** POST /api/v1/load-plans/:id/mark-loaded */
  markLoaded: async (planId: string, vehicleId: string): Promise<LoadPlan> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const plan = ensureMockPlan(vehicleId);
        const assignedCount = plan.bays.reduce((sum, b) => sum + b.unitIds.length, 0);
        if (assignedCount === 0) {
          throw new ApiError(
            'Cannot mark an empty load plan as loaded.',
            422,
            'EMPTY_LOAD_PLAN',
          );
        }
        const now = new Date().toISOString();
        const updated: LoadPlan = {
          ...structuredClone(plan),
          status: 'loaded',
          loadedAt: now,
          updatedAt: now,
        };
        mockPlanStore.set(vehicleId, updated);
        return updated;
      });
    }
    await apiClient.post(`/load-plans/${planId}/mark-loaded`);
    return loadPlanningApi.getPlanByVehicle(vehicleId);
  },

  /** GET /api/v1/load-plans/:id/balance */
  getBalance: async (planId: string, vehicleId?: string): Promise<LoadPlanBalance> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const stored =
          Array.from(mockPlanStore.values()).find((p) => p.id === planId) ??
          (vehicleId ? ensureMockPlan(vehicleId) : ensureMockPlan(mockDb.vehicles[0].id));
        return computeMockBalance(stored);
      });
    }

    const res = await apiClient.get<LaravelEnvelope<unknown>>(`/load-plans/${planId}/balance`);
    const data = toCamelCaseDeep<ApiLoadPlanBalance>(res.data.data);
    return {
      loadPlanId: String(data.loadPlanId),
      publicId: data.publicId,
      code: data.code,
      totalWeightKg: Number(data.totalWeightKg ?? 0),
      vehicleCapacityKg: Number(data.vehicleCapacityKg ?? 0),
      capacityUsedPercent: Number(data.capacityUsedPercent ?? 0),
      leftRightBalance: {
        leftKg: Number(data.leftRightBalance?.leftKg ?? 0),
        rightKg: Number(data.leftRightBalance?.rightKg ?? 0),
        leftPercent: Number(data.leftRightBalance?.leftPercent ?? 50),
        rightPercent: Number(data.leftRightBalance?.rightPercent ?? 50),
      },
      frontRearBalance: {
        frontKg: Number(data.frontRearBalance?.frontKg ?? 0),
        rearKg: Number(data.frontRearBalance?.rearKg ?? 0),
        frontPercent: Number(data.frontRearBalance?.frontPercent ?? 50),
        rearPercent: Number(data.frontRearBalance?.rearPercent ?? 50),
      },
      isBalanced: Boolean(data.isBalanced),
      warnings: Array.isArray(data.warnings) ? data.warnings : [],
    };
  },

  /** GET /api/v1/vehicles/:id/gantt?from=&to= */
  getVehicleGantt: async (
    vehicleId: string,
    params?: { from?: string; to?: string },
  ): Promise<ApiGanttBar[]> => {
    if (USE_MOCKS) {
      return mockRequest(() => {
        const fromMs = params?.from ? new Date(params.from).getTime() : Number.NEGATIVE_INFINITY;
        const toMs = params?.to ? new Date(params.to).getTime() : Number.POSITIVE_INFINITY;

        return mockDb.shipments
          .filter((s) => s.vehicleId === vehicleId)
          .filter((s) => {
            const startMs = new Date(s.scheduledDeparture).getTime();
            const endMs = new Date(s.estimatedArrival).getTime();
            return startMs <= toMs && endMs >= fromMs;
          })
          .map((s, idx): ApiGanttBar => ({
            id: Number(s.id.replace(/\D/g, '')) || idx + 1,
            publicId: s.id,
            reference: s.reference,
            label: `${s.origin.city} → ${s.destination.city}`,
            customer: s.customer,
            start: s.scheduledDeparture,
            end: s.estimatedArrival,
            status:
              s.status === 'delivered'
                ? 'completed'
                : ['in_transit', 'loading', 'delayed'].includes(s.status)
                  ? 'active'
                  : 'scheduled',
            shipmentStatus: s.status,
            progressPercent: s.progressPct,
          }));
      });
    }

    const query: Record<string, string> = {};
    if (params?.from) query.from = params.from;
    if (params?.to) query.to = params.to;

    const res = await apiClient.get<LaravelEnvelope<unknown[]>>(`/vehicles/${vehicleId}/gantt`, {
      params: Object.keys(query).length > 0 ? query : undefined,
    });
    return toCamelCaseDeep<ApiGanttBar[]>(res.data.data ?? []);
  },
};
