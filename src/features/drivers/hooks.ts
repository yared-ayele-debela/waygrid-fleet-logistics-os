import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ListQueryParams } from '@/api/client';
import { driversApi, type DriverInput } from '@/api/drivers';
import { useCan } from '@/hooks/useCan';

export const driverKeys = {
  all: ['drivers'] as const,
  list: (params?: ListQueryParams) => [...driverKeys.all, 'list', params ?? {}] as const,
  paginated: (params: ListQueryParams) => [...driverKeys.all, 'paginated', params] as const,
  detail: (id: string) => [...driverKeys.all, 'detail', id] as const,
};

export function useDrivers(params?: ListQueryParams, enabled = true) {
  const canViewDrivers = useCan('drivers.view');
  return useQuery({
    queryKey: driverKeys.list(params),
    queryFn: () => driversApi.listDrivers(params),
    enabled: canViewDrivers && enabled,
  });
}

export function useDriversPage(params: ListQueryParams) {
  return useQuery({
    queryKey: driverKeys.paginated(params),
    queryFn: () => driversApi.listPaginated(params),
    placeholderData: keepPreviousData,
  });
}

export function useDriverDetail(id: string) {
  return useQuery({
    queryKey: driverKeys.detail(id),
    queryFn: () => driversApi.getDriverDetail(id),
    enabled: Boolean(id),
  });
}

export function useCreateDriver() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: DriverInput) => driversApi.createDriver(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: driverKeys.all });
    },
  });
}

export function useUpdateDriver() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<DriverInput> }) =>
      driversApi.updateDriver(id, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: driverKeys.all });
      void queryClient.invalidateQueries({ queryKey: driverKeys.detail(variables.id) });
    },
  });
}

export function useResolveDriverViolation(driverId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (violationId: string) =>
      driversApi.resolveViolation(driverId, violationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: driverKeys.detail(driverId) });
      void queryClient.invalidateQueries({ queryKey: driverKeys.all });
    },
  });
}
