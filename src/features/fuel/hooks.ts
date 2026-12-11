import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ListQueryParams } from '@/api/client';
import { fuelApi, type CreateFuelEntryInput } from '@/api/fuel';

export const fuelKeys = {
  all: ['fuel'] as const,
  overview: () => [...fuelKeys.all, 'overview'] as const,
  logs: (params: ListQueryParams) => [...fuelKeys.all, 'logs', params] as const,
};

export function useFuelOverview() {
  return useQuery({
    queryKey: fuelKeys.overview(),
    queryFn: () => fuelApi.getFuelOverview(),
  });
}

export function useFuelLogs(params: ListQueryParams) {
  return useQuery({
    queryKey: fuelKeys.logs(params),
    queryFn: () => fuelApi.listLogs(params),
    placeholderData: keepPreviousData,
  });
}

export function useAddFuelEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateFuelEntryInput) => fuelApi.addFuelEntry(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: fuelKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}
