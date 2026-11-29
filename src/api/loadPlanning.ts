import type { FreightUnit, LoadPlan, TruckBay } from '@/types';
import type { ApiFreightUnit, ApiGanttBar, ApiLoadPlan, ApiVehicleBaysResponse } from '@/types/api';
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
    maxCapacityKg: vehicle.capacityKg,
    bays,
    unassignedUnits: sourceUnits.filter((u) => !assigned.has(u.id)),
    unitsById,
    updatedAt: new Date().toISOString(),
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

    if (!planId) {
      try {
        const created = await apiClient.post<LaravelEnvelope<unknown>>('/load-plans', {
          vehicle_id: baysData.vehicle.id,
        });
        const lp = toCamelCaseDeep<ApiLoadPlan>(created.data.data);
        planId = String(lp.id);
        planCode = lp.code;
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
        row: (b.row <= 1 ? 0 : 1) as 0 | 1,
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
      return mockRequest(() => ensureMockPlan(vehicleId));
    }
    await apiClient.post(`/load-plans/${planId}/mark-loaded`);
    return loadPlanningApi.getPlanByVehicle(vehicleId);
  },

  /** GET /api/v1/vehicles/:id/gantt */
  getVehicleGantt: async (vehicleId: string): Promise<ApiGanttBar[]> => {
    if (USE_MOCKS) {
      return mockRequest(() => []);
    }
    const res = await apiClient.get<LaravelEnvelope<unknown[]>>(`/vehicles/${vehicleId}/gantt`);
    return toCamelCaseDeep<ApiGanttBar[]>(res.data.data ?? []);
  },
};
