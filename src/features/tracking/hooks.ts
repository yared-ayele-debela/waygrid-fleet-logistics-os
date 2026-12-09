import { useQuery } from '@tanstack/react-query';
import { trackingApi } from '@/api/tracking';
import { POLLING_INTERVAL_MS, REVERB_ENABLED } from '@/lib/realtime';

export const trackingKeys = {
  all: ['tracking'] as const,
  live: () => [...trackingKeys.all, 'live'] as const,
  history: (vehicleId: string, from?: string, to?: string) =>
    [...trackingKeys.all, 'history', vehicleId, from, to] as const,
};

export function useLiveTracking() {
  return useQuery({
    queryKey: trackingKeys.live(),
    queryFn: () => trackingApi.getLiveTracking(),
    staleTime: 5_000,
    refetchInterval: REVERB_ENABLED ? false : POLLING_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });
}

export function useVehiclePlaybackHistory(vehicleId: string | null, from?: string, to?: string) {
  return useQuery({
    queryKey: trackingKeys.history(vehicleId ?? '', from, to),
    queryFn: () => trackingApi.getVehicleHistory(vehicleId!, from, to),
    enabled: Boolean(vehicleId),
  });
}
