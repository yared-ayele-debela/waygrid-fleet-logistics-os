import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dashboardApi } from '@/api/dashboard';
import { POLLING_INTERVAL_MS, REVERB_ENABLED } from '@/lib/realtime';

export const dashboardKeys = {
  all: ['dashboard'] as const,
  summary: (region: 'ALL' | 'EU' | 'US', from?: string, to?: string) =>
    [...dashboardKeys.all, 'summary', region, from, to] as const,
  alerts: (limit = 10) => [...dashboardKeys.all, 'alerts', limit] as const,
};

export function useDashboardSummary(
  region: 'ALL' | 'EU' | 'US',
  from?: string,
  to?: string,
) {
  return useQuery({
    queryKey: dashboardKeys.summary(region, from, to),
    queryFn: () => dashboardApi.getSummary(region),
    staleTime: 5_000,
    refetchInterval: REVERB_ENABLED ? false : POLLING_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useHeaderAlerts(enabled: boolean, limit = 10) {
  return useQuery({
    queryKey: dashboardKeys.alerts(limit),
    queryFn: () => dashboardApi.getAlerts(limit),
    enabled,
    staleTime: 15_000,
    refetchInterval: REVERB_ENABLED ? false : 30_000,
    refetchIntervalInBackground: false,
  });
}

export function useResolveAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (alertId: string) => dashboardApi.resolveAlert(alertId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}
