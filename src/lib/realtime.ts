import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { USE_MOCKS } from '@/api/client';
import { useAuthStore } from '@/stores/useAuthStore';
import { dashboardKeys } from '@/features/dashboard/hooks';
import { dispatchKeys } from '@/features/dispatch/hooks';
import { shipmentKeys } from '@/features/shipments/hooks';
import { trackingKeys } from '@/features/tracking/hooks';
import type { Shipment, ShipmentStatus } from '@/types';

/**
 * Fallback polling cadence (10 seconds) for live tracking and dashboard KPIs
 * when VITE_REVERB_ENABLED is not "true". When Reverb is enabled, hooks disable
 * polling and rely on WebSocket push invalidations below.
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

export type RealtimeConnectionStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'failed';

export interface ShipmentStatusChangedPayload {
  shipment_id: number;
  public_id: string;
  reference: string;
  previous_status: string;
  status: string;
  progress_percent: number;
  updated_at: string;
}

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

declare global {
  interface Window {
    Pusher?: typeof Pusher;
  }
}

let sharedEcho: Echo<'reverb'> | null = null;
let sharedEchoToken: string | null = null;
let connectionStatus: RealtimeConnectionStatus = 'idle';
const statusListeners = new Set<() => void>();

function setConnectionStatus(next: RealtimeConnectionStatus): void {
  if (connectionStatus === next) return;
  connectionStatus = next;
  statusListeners.forEach((listener) => listener());
}

function subscribeConnectionStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

function getConnectionStatusSnapshot(): RealtimeConnectionStatus {
  return connectionStatus;
}

function mapPusherState(state: string): RealtimeConnectionStatus {
  switch (state) {
    case 'connected':
      return 'connected';
    case 'connecting':
      return 'connecting';
    case 'unavailable':
      return 'reconnecting';
    case 'failed':
      return 'failed';
    case 'disconnected':
    default:
      return 'disconnected';
  }
}

function getOrCreateEcho(token: string, config: RealtimeConfig): Echo<'reverb'> {
  if (sharedEcho && sharedEchoToken === token) {
    return sharedEcho;
  }

  if (sharedEcho) {
    sharedEcho.disconnect();
    sharedEcho = null;
    sharedEchoToken = null;
  }

  if (typeof window !== 'undefined') {
    window.Pusher = Pusher;
  }

  setConnectionStatus('connecting');

  const echo = new Echo<'reverb'>({
    broadcaster: 'reverb',
    key: config.appKey,
    wsHost: config.wsHost,
    wsPort: config.wsPort,
    wssPort: config.wsPort,
    forceTLS: config.scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    authEndpoint: config.authEndpoint,
    auth: {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    },
  });

  const pusherConnection = echo.connector?.pusher?.connection;
  if (pusherConnection) {
    setConnectionStatus(mapPusherState(pusherConnection.state));
    pusherConnection.bind('state_change', (states: { current: string }) => {
      setConnectionStatus(mapPusherState(states.current));
    });
  }

  sharedEcho = echo;
  sharedEchoToken = token;
  return echo;
}

function teardownSharedEcho(echoToClose?: Echo<'reverb'>): void {
  if (echoToClose && sharedEcho !== echoToClose) {
    echoToClose.disconnect();
    return;
  }
  if (sharedEcho) {
    sharedEcho.disconnect();
    sharedEcho = null;
    sharedEchoToken = null;
  }
  setConnectionStatus('idle');
}

export function useRealtimeConnectionStatus(): RealtimeConnectionStatus {
  return useSyncExternalStore(
    subscribeConnectionStatus,
    getConnectionStatusSnapshot,
    () => 'idle',
  );
}

/**
 * Central Laravel Echo + Reverb realtime subscription bridge mounted inside `App.tsx`.
 *
 * Subscribes to private channels defined in `backend/routes/channels.php`
 * (`fleet.tracking`, `alerts.feed`, and `dispatch.board` for dispatch-capable roles)
 * and invalidates the corresponding TanStack Query caches on push events.
 */
export function useRealtimeSubscriptions(): void {
  const queryClient = useQueryClient();
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userRole = useAuthStore((s) => s.user?.role);

  useEffect(() => {
    const config = getRealtimeConfig();
    if (!config.enabled || !isAuthenticated || !token) {
      teardownSharedEcho();
      return;
    }

    const invalidateRealtimeTopic = (topic: 'tracking' | 'dispatch' | 'alerts' | 'shipments') => {
      switch (topic) {
        case 'tracking':
          void queryClient.invalidateQueries({ queryKey: trackingKeys.live() });
          break;
        case 'dispatch':
          void queryClient.invalidateQueries({ queryKey: dispatchKeys.all });
          void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
          break;
        case 'alerts':
          void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
          break;
        case 'shipments':
          void queryClient.invalidateQueries({ queryKey: shipmentKeys.all });
          void queryClient.invalidateQueries({ queryKey: dispatchKeys.all });
          void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
          break;
      }
    };

    const echo = getOrCreateEcho(token, config);
    const canSubscribeDispatch =
      userRole === 'admin' || userRole === 'dispatcher' || userRole === 'fleet_manager';

    echo
      .private(REALTIME_CHANNELS.fleetTracking)
      .listen(REALTIME_EVENTS.vehiclePositionUpdated, () => invalidateRealtimeTopic('tracking'));

    echo
      .private(REALTIME_CHANNELS.alertsFeed)
      .listen(REALTIME_EVENTS.alertCreated, () => invalidateRealtimeTopic('alerts'));

    if (canSubscribeDispatch) {
      echo
        .private(REALTIME_CHANNELS.dispatchBoard)
        .listen(REALTIME_EVENTS.dispatchBoardUpdated, () => invalidateRealtimeTopic('dispatch'))
        .listen(REALTIME_EVENTS.shipmentStatusChanged, () => invalidateRealtimeTopic('shipments'));
    }

    return () => {
      echo.leave(REALTIME_CHANNELS.fleetTracking);
      echo.leave(REALTIME_CHANNELS.alertsFeed);
      if (canSubscribeDispatch) {
        echo.leave(REALTIME_CHANNELS.dispatchBoard);
      }
      teardownSharedEcho(echo);
    };
  }, [isAuthenticated, token, userRole, queryClient]);
}

/**
 * Subscribe to live `ShipmentStatusChanged` broadcasts on `private-shipments.{publicId}`
 * so `ShipmentDetailPage` updates status & progress bar immediately without a reload.
 */
export function useShipmentRealtime(
  shipmentChannelId?: string | null,
  shipmentQueryId?: string,
): RealtimeConnectionStatus {
  const queryClient = useQueryClient();
  const token = useAuthStore((s) => s.token);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const status = useRealtimeConnectionStatus();

  useEffect(() => {
    const config = getRealtimeConfig();
    if (!config.enabled || !isAuthenticated || !token || !shipmentChannelId) {
      return;
    }

    const echo = getOrCreateEcho(token, config);
    const channelName = REALTIME_CHANNELS.shipment(shipmentChannelId);
    const detailKeyId = shipmentQueryId || shipmentChannelId;

    echo
      .private(channelName)
      .listen(
        REALTIME_EVENTS.shipmentStatusChanged,
        (payload: ShipmentStatusChangedPayload) => {
          const mappedStatus: ShipmentStatus =
            payload.status === 'cancelled'
              ? 'delayed'
              : (payload.status as ShipmentStatus);

          queryClient.setQueryData<Shipment>(shipmentKeys.detail(detailKeyId), (prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              status: mappedStatus,
              progressPct:
                typeof payload.progress_percent === 'number'
                  ? payload.progress_percent
                  : prev.progressPct,
            };
          });

          void queryClient.invalidateQueries({ queryKey: shipmentKeys.detail(detailKeyId) });
          void queryClient.invalidateQueries({ queryKey: shipmentKeys.all });
          void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
        },
      );

    return () => {
      echo.leave(channelName);
    };
  }, [isAuthenticated, token, shipmentChannelId, shipmentQueryId, queryClient]);

  return status;
}
