import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { USE_MOCKS } from '@/api/client';
import { useAuthStore } from '@/stores/useAuthStore';
import { dashboardKeys } from '@/features/dashboard/hooks';
import { dispatchKeys } from '@/features/dispatch/hooks';
import { shipmentKeys } from '@/features/shipments/hooks';
import { trackingKeys } from '@/features/tracking/hooks';

/**
 * Active polling cadence (10 seconds) for live tracking and dashboard KPIs.
 * Once Laravel Echo + Reverb is enabled via VITE_REVERB_ENABLED=true,
 * hooks can disable polling and rely on WebSocket push invalidations below.
 */
export const POLLING_INTERVAL_MS = 10_000;

export const REVERB_ENABLED = import.meta.env.VITE_REVERB_ENABLED === 'true';

/**
 * Private channel & event names matching `backend/routes/channels.php`
 * and `backend/app/Events/*`.
 */
export const REALTIME_CHANNELS = {
  fleetTracking: 'fleet.tracking',
  dispatchBoard: 'dispatch.board',
  alertsFeed: 'alerts.feed',
  vehicle: (vehicleId: string | number) => `vehicles.${vehicleId}`,
  shipment: (shipmentId: string | number) => `shipments.${shipmentId}`,
} as const;

export const REALTIME_EVENTS = {
  vehiclePositionUpdated: '.VehiclePositionUpdated',
  dispatchBoardUpdated: '.DispatchBoardUpdated',
  alertCreated: '.AlertCreated',
  shipmentStatusChanged: '.ShipmentStatusChanged',
} as const;

export interface RealtimeConfig {
  enabled: boolean;
  appKey: string;
  wsHost: string;
  wsPort: number;
  scheme: 'http' | 'https';
  authEndpoint: string;
}

export function getRealtimeConfig(): RealtimeConfig {
  const apiBase = (
    import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1'
  ).replace(/\/api\/v1\/?$/, '');

  return {
    enabled: REVERB_ENABLED && !USE_MOCKS,
    appKey: import.meta.env.VITE_REVERB_APP_KEY || 'haulora-reverb-key',
    wsHost: import.meta.env.VITE_REVERB_HOST || '127.0.0.1',
    wsPort: Number(import.meta.env.VITE_REVERB_PORT || 8080),
    scheme: import.meta.env.VITE_REVERB_SCHEME === 'https' ? 'https' : 'http',
    authEndpoint: `${apiBase}/broadcasting/auth`,
  };
}

/**
 * Central realtime subscription bridge mounted inside `App.tsx`.
 *
 * Currently uses TanStack Query 10-second polling (`POLLING_INTERVAL_MS`) on
 * Dashboard and Live Tracking. To switch to Laravel Echo + Reverb later:
 *
 * 1. Install client packages: `pnpm add laravel-echo pusher-js`
 * 2. Set `VITE_REVERB_ENABLED=true` in `.env` and start `php artisan reverb:start`
 * 3. Initialize `new Echo({ broadcaster: 'reverb', ... })` inside this effect
 *    using `config` and `Authorization: Bearer ${token}` for `/broadcasting/auth`,
 *    then subscribe to `REALTIME_CHANNELS.*` and call `invalidateRealtimeTopic(...)`.
 */
export function useRealtimeSubscriptions(): void {
  const queryClient = useQueryClient();
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    const config = getRealtimeConfig();
    if (!config.enabled || !isAuthenticated || !token) {
      return;
    }

    const invalidateRealtimeTopic = (topic: 'tracking' | 'dispatch' | 'alerts' | 'shipments') => {
      switch (topic) {
        case 'tracking':
          void queryClient.invalidateQueries({ queryKey: trackingKeys.live() });
          break;
        case 'dispatch':
          void queryClient.invalidateQueries({ queryKey: dispatchKeys.all });
          break;
        case 'alerts':
          void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
          break;
        case 'shipments':
          void queryClient.invalidateQueries({ queryKey: shipmentKeys.all });
          void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
          break;
      }
    };

    /*
     * Laravel Echo + Reverb drop-in wiring:
     *
     * import Echo from 'laravel-echo';
     * import Pusher from 'pusher-js';
     * window.Pusher = Pusher;
     *
     * const echo = new Echo({
     *   broadcaster: 'reverb',
     *   key: config.appKey,
     *   wsHost: config.wsHost,
     *   wsPort: config.wsPort,
     *   wssPort: config.wsPort,
     *   forceTLS: config.scheme === 'https',
     *   enabledTransports: ['ws', 'wss'],
     *   authEndpoint: config.authEndpoint,
     *   auth: { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } },
     * });
     *
     * echo.private(REALTIME_CHANNELS.fleetTracking)
     *   .listen(REALTIME_EVENTS.vehiclePositionUpdated, () => invalidateRealtimeTopic('tracking'));
     *
     * echo.private(REALTIME_CHANNELS.dispatchBoard)
     *   .listen(REALTIME_EVENTS.dispatchBoardUpdated, () => invalidateRealtimeTopic('dispatch'));
     *
     * echo.private(REALTIME_CHANNELS.alertsFeed)
     *   .listen(REALTIME_EVENTS.alertCreated, () => invalidateRealtimeTopic('alerts'));
     *
     * return () => {
     *   echo.leave(REALTIME_CHANNELS.fleetTracking);
     *   echo.leave(REALTIME_CHANNELS.dispatchBoard);
     *   echo.leave(REALTIME_CHANNELS.alertsFeed);
     *   echo.disconnect();
     * };
     */
    void invalidateRealtimeTopic;
  }, [isAuthenticated, token, queryClient]);
}
