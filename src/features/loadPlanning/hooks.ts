import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { USE_MOCKS } from '@/api/client';
import { loadPlanningApi } from '@/api/loadPlanning';
import type { LoadPlan } from '@/types';
import type { ApiGanttBar } from '@/types/api';

export const loadPlanKeys = {
  all: ['load-plans'] as const,
  byVehicle: (vehicleId: string) => [...loadPlanKeys.all, 'vehicle', vehicleId] as const,
  balance: (planId: string) => [...loadPlanKeys.all, 'balance', planId] as const,
  gantt: (vehicleId: string, from?: string, to?: string) =>
    [...loadPlanKeys.all, 'gantt', vehicleId, from ?? '', to ?? ''] as const,
};

export function useVehicleLoadPlan(vehicleId: string) {
  return useQuery({
    queryKey: loadPlanKeys.byVehicle(vehicleId),
    queryFn: () => loadPlanningApi.getPlanByVehicle(vehicleId),
    enabled: Boolean(vehicleId),
  });
}

export function useLoadPlanBalance(planId?: string, vehicleId?: string) {
  const canQuery = Boolean(planId) && (USE_MOCKS || !planId!.startsWith('plan-'));
  return useQuery({
    queryKey: loadPlanKeys.balance(planId ?? ''),
    queryFn: () => loadPlanningApi.getBalance(planId!, vehicleId),
    enabled: canQuery,
  });
}

export function useVehicleGantt(
  vehicleId: string,
  params?: { from?: string; to?: string },
) {
  return useQuery({
    queryKey: loadPlanKeys.gantt(vehicleId, params?.from, params?.to),
    queryFn: () => loadPlanningApi.getVehicleGantt(vehicleId, params),
    enabled: Boolean(vehicleId),
  });
}

export function useFleetGantt(
  vehicleIds: string[],
  params?: { from?: string; to?: string },
) {
  const results = useQueries({
    queries: vehicleIds.map((vehicleId) => ({
      queryKey: loadPlanKeys.gantt(vehicleId, params?.from, params?.to),
      queryFn: () => loadPlanningApi.getVehicleGantt(vehicleId, params),
      enabled: Boolean(vehicleId),
    })),
  });

  const barsByVehicleId: Record<string, ApiGanttBar[]> = {};
  vehicleIds.forEach((id, idx) => {
    barsByVehicleId[id] = results[idx]?.data ?? [];
  });

  return {
    barsByVehicleId,
    isLoading: results.some((r) => r.isLoading),
    isFetching: results.some((r) => r.isFetching),
    isError: results.some((r) => r.isError),
    refetchAll: () => Promise.all(results.map((r) => r.refetch())),
  };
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

    onSettled: (_data, _err, vars) => {
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: loadPlanKeys.balance(vars.planId) });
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
      void queryClient.invalidateQueries({ queryKey: loadPlanKeys.balance(saved.id) });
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
      void queryClient.invalidateQueries({ queryKey: loadPlanKeys.balance(cloned.id) });
    },
  });
}

export function useMarkLoadPlanLoaded() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, vehicleId }: { planId: string; vehicleId: string }) =>
      loadPlanningApi.markLoaded(planId, vehicleId),
    onSuccess: (updated, { planId }) => {
      queryClient.setQueryData(loadPlanKeys.byVehicle(updated.vehicleId), updated);
      void queryClient.invalidateQueries({ queryKey: loadPlanKeys.balance(planId) });
      void queryClient.invalidateQueries({ queryKey: loadPlanKeys.balance(updated.id) });
      void queryClient.invalidateQueries({ queryKey: ['vehicles'] });
      void queryClient.invalidateQueries({ queryKey: ['shipments'] });
      void queryClient.invalidateQueries({ queryKey: ['freight-units'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
