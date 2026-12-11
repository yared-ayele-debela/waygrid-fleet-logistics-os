import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loadPlanningApi } from '@/api/loadPlanning';
import type { LoadPlan } from '@/types';

export const loadPlanKeys = {
  all: ['load-plans'] as const,
  byVehicle: (vehicleId: string) => [...loadPlanKeys.all, 'vehicle', vehicleId] as const,
  gantt: (vehicleId: string) => [...loadPlanKeys.all, 'gantt', vehicleId] as const,
};

export function useVehicleLoadPlan(vehicleId: string) {
  return useQuery({
    queryKey: loadPlanKeys.byVehicle(vehicleId),
    queryFn: () => loadPlanningApi.getPlanByVehicle(vehicleId),
    enabled: Boolean(vehicleId),
  });
}

/**
 * Optimistic bay assignment with automatic rollback if Laravel returns 422
 * (e.g. BAY_OCCUPIED, BAY_WEIGHT_EXCEEDED, VEHICLE_CAPACITY_EXCEEDED).
 */
export function useAssignUnitToBay(vehicleId: string) {
  const queryClient = useQueryClient();
  const key = loadPlanKeys.byVehicle(vehicleId);

  return useMutation({
    mutationFn: ({
      planId,
      freightUnitId,
      bayId,
    }: {
      planId: string;
      freightUnitId: string;
      bayId: string;
    }) => loadPlanningApi.assignUnitToBay(planId, vehicleId, freightUnitId, bayId),

    onMutate: async ({ freightUnitId, bayId }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<LoadPlan>(key);

      if (previous) {
        const optimistic = structuredClone(previous);
        for (const b of optimistic.bays) {
          b.unitIds = b.unitIds.filter((id) => id !== freightUnitId);
        }
        const target = optimistic.bays.find((b) => b.id === bayId);
        if (target) target.unitIds.push(freightUnitId);
        if (optimistic.unitsById[freightUnitId]) {
          optimistic.unitsById[freightUnitId].bayId = bayId;
        }
        const loaded = new Set(optimistic.bays.flatMap((b) => b.unitIds));
        optimistic.unassignedUnits = Object.values(optimistic.unitsById).filter(
          (u) => !loaded.has(u.id),
        );
        queryClient.setQueryData(key, optimistic);
      }

      return { previous };
    },

    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(key, context.previous);
      }
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: ['freight-units'] });
    },
  });
}

export function useSaveLoadPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (plan: LoadPlan) => loadPlanningApi.savePlan(plan),
    onSuccess: (saved) => {
      queryClient.setQueryData(loadPlanKeys.byVehicle(saved.vehicleId), saved);
      void queryClient.invalidateQueries({ queryKey: ['freight-units'] });
    },
  });
}

export function useDuplicateLoadPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      sourceId,
      targetId,
      sourcePlanId,
    }: {
      sourceId: string;
      targetId: string;
      sourcePlanId?: string;
    }) => loadPlanningApi.duplicatePlanToVehicle(sourceId, targetId, sourcePlanId),
    onSuccess: (cloned) => {
      queryClient.setQueryData(loadPlanKeys.byVehicle(cloned.vehicleId), cloned);
    },
  });
}
