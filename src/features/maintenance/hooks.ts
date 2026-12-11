import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { maintenanceApi, type CreateWorkOrderInput } from '@/api/maintenance';
import type { WorkOrderStatus } from '@/types';

export const maintenanceKeys = {
  all: ['maintenance'] as const,
  overview: () => [...maintenanceKeys.all, 'overview'] as const,
};

export function useMaintenanceOverview() {
  return useQuery({
    queryKey: maintenanceKeys.overview(),
    queryFn: () => maintenanceApi.getMaintenanceOverview(),
  });
}

export function useCreateWorkOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkOrderInput) => maintenanceApi.createWorkOrder(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: maintenanceKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useUpdateWorkOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: WorkOrderStatus }) =>
      maintenanceApi.updateOrderStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: maintenanceKeys.all });
    },
  });
}
