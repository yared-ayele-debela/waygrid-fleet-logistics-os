import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dispatchApi } from '@/api/dispatch';
import type { DispatchJob, DispatchStatus } from '@/types';

export const dispatchKeys = {
  all: ['dispatch'] as const,
  board: () => [...dispatchKeys.all, 'board'] as const,
};

export function useDispatchBoard() {
  return useQuery({
    queryKey: dispatchKeys.board(),
    queryFn: () => dispatchApi.listJobs(),
  });
}

/**
 * Optimistic Kanban card move with automatic rollback on API error.
 */
export function useMoveDispatchJob() {
  const queryClient = useQueryClient();
  const boardKey = dispatchKeys.board();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: DispatchStatus }) =>
      dispatchApi.moveJob(id, status),

    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: boardKey });
      const previous = queryClient.getQueryData<DispatchJob[]>(boardKey);

      if (previous) {
        queryClient.setQueryData<DispatchJob[]>(
          boardKey,
          previous.map((job) =>
            job.id === id
              ? {
                  ...job,
                  status,
                  ...(status === 'unassigned'
                    ? {
                        vehicleId: null,
                        vehiclePlate: null,
                        driverId: null,
                        driverName: null,
                      }
                    : {}),
                }
              : job,
          ),
        );
      }

      return { previous };
    },

    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(boardKey, context.previous);
      }
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: dispatchKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['shipments'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useAssignDispatchJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      jobId,
      shipmentId,
      vehicleId,
      driverId,
    }: {
      jobId: string;
      shipmentId: string;
      vehicleId: string;
      driverId: string;
    }) => dispatchApi.assignJob(jobId, { shipmentId, vehicleId, driverId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: dispatchKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['shipments'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useResendDispatchToDriver() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (jobId: string) => dispatchApi.resendToDriver(jobId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: dispatchKeys.all });
    },
  });
}
