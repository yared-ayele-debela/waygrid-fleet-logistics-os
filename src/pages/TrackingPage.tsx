import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveTracking, useVehiclePlaybackHistory } from '@/features/tracking/hooks';
import {
  Clock,
  ExternalLink,
  Fuel,
  Gauge,
  Pause,
  Play,
  Radar,
  RotateCcw,
  Search,
  Thermometer,
  X,
} from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  MapView,
  SkeletonChart,
  StatusBadge,
} from '@/components/shared';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

export function TrackingPage() {
  const navigate = useNavigate();

  const [region, setRegion] = useState<'ALL' | 'EU' | 'US'>('ALL');
  const [search, setSearch] = useState('');
  const [showGeofences, setShowGeofences] = useState(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [playbackMode, setPlaybackMode] = useState(false);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const query = useLiveTracking();
  const historyQuery = useVehiclePlaybackHistory(playbackMode ? selectedVehicleId : null);

  const allItems = query.data?.vehicles ?? [];

  useEffect(() => {
    if (selectedVehicleId === null && allItems[0]?.vehicle.id) {
      setSelectedVehicleId(allItems[0].vehicle.id);
    }
  }, [selectedVehicleId, allItems]);
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allItems.filter((item) => {
      if (region !== 'ALL' && item.vehicle.region !== region) return false;
      if (!q) return true;
      return (
        item.vehicle.plate.toLowerCase().includes(q) ||
        (item.vehicle.driverName ?? '').toLowerCase().includes(q) ||
        item.vehicle.depotName.toLowerCase().includes(q)
      );
    });
  }, [allItems, region, search]);

  const selectedItem = useMemo(
    () => allItems.find((i) => i.vehicle.id === selectedVehicleId) ?? null,
    [allItems, selectedVehicleId],
  );

  const playbackTrack = useMemo(
    () =>
      historyQuery.data && historyQuery.data.length > 0
        ? historyQuery.data
        : selectedItem?.playbackPoints ?? [],
    [historyQuery.data, selectedItem],
  );

  // Animate playback slider
  useEffect(() => {
    if (!isPlaying || !playbackMode || playbackTrack.length === 0) return;
    const maxIdx = playbackTrack.length - 1;
    const timer = window.setInterval(() => {
      setPlaybackIndex((prev) => {
        if (prev >= maxIdx) {
          setIsPlaying(false);
          return maxIdx;
        }
        return prev + 1;
      });
    }, 950);
    return () => window.clearInterval(timer);
  }, [isPlaying, playbackMode, playbackTrack.length]);

  if (query.isLoading) {
    return <SkeletonChart heightClass="h-[620px]" />;
  }

  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Live GPS Telemetry Unavailable"
        message={
          query.error instanceof Error
            ? query.error.message
            : 'Unable to fetch vehicle coordinates.'
        }
        onRetry={() => query.refetch()}
      />
    );
  }

  const activePlaybackPoint =
    playbackMode && playbackTrack.length > 0
      ? playbackTrack[Math.min(playbackIndex, playbackTrack.length - 1)]
      : null;

  const mapMarkers = filteredItems.map((item) => {
    const isSelected = item.vehicle.id === selectedVehicleId;
    const lat =
      isSelected && activePlaybackPoint
        ? activePlaybackPoint.lat
        : item.vehicle.telemetry.lat;
    const lng =
      isSelected && activePlaybackPoint
        ? activePlaybackPoint.lng
        : item.vehicle.telemetry.lng;

    return {
      id: item.vehicle.id,
      lat,
      lng,
      label: `${item.vehicle.plate} • ${item.vehicle.make} ${item.vehicle.model}`,
      sublabel: item.vehicle.driverName
        ? `Driver: ${item.vehicle.driverName}`
        : item.vehicle.depotName,
      status: item.vehicle.status,
      speedKmh:
        isSelected && activePlaybackPoint
          ? activePlaybackPoint.speedKmh
          : item.vehicle.telemetry.speedKmh,
      eta: item.etaLabel,
      selected: isSelected,
    };
  });

  const mapRoutes = selectedItem
    ? [
        {
          id: `route-${selectedItem.vehicle.id}`,
          positions: selectedItem.routePositions,
          color: '#7C3AED',
        },
        ...(playbackMode
          ? [
              {
                id: `played-${selectedItem.vehicle.id}`,
                positions:
                  playbackTrack.length > 0
                    ? (playbackTrack
                        .slice(0, playbackIndex + 1)
                        .map((p) => [p.lat, p.lng]) as [number, number][])
                    : selectedItem.routePositions.slice(0, playbackIndex + 1),
                color: '#84CC16',
              },
            ]
          : []),
      ]
    : filteredItems
        .filter((i) => i.vehicle.status === 'in_transit')
        .slice(0, 6)
        .map((i) => ({
          id: `corridor-${i.vehicle.id}`,
          positions: i.routePositions,
          color: '#7C3AED',
          dashed: true,
        }));

  const geofences = showGeofences
    ? query.data.geofences
        .filter((g) => (region === 'ALL' ? true : region === 'EU' ? g.lng > -10 : g.lng < -10))
        .map((g) => ({
          id: g.id,
          name: g.name,
          lat: g.lat,
          lng: g.lng,
          radiusMeters: g.radiusMeters,
          color: g.color,
        }))
    : [];

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Live Tracking</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-lime-100 px-2.5 py-0.5 text-xs font-semibold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
              <Radar className="h-3 w-3 animate-pulse" />
              {filteredItems.length} Units Online
            </span>
          </div>
          <p className="text-xs text-muted">
            Real-time GPS markers, corridor polylines, hub geofences, and historical route playback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-border bg-subtle p-1">
            {(['ALL', 'EU', 'US'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegion(r)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold transition-all',
                  region === r ? 'bg-brand-600 text-white shadow-sm' : 'text-muted hover:text-ink',
                )}
              >
                {r}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowGeofences((v) => !v)}
            className={cn(
              'haulora-btn-secondary py-1.5 text-xs',
              showGeofences && 'border-brand-400 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300',
            )}
          >
            Geofences: {showGeofences ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Main Split: Side Vehicle List + Full Map & Playback Controls */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Side Vehicle List */}
        <aside className="haulora-card flex flex-col overflow-hidden lg:col-span-4 xl:col-span-3 lg:h-[640px]">
          <div className="border-b border-border p-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter plate, driver, hub..."
                aria-label="Filter tracked vehicles"
                className="haulora-input rounded-full pl-9 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="scrollbar-thin flex-1 divide-y divide-border overflow-y-auto max-h-[320px] lg:max-h-none">
            {filteredItems.length === 0 ? (
              <div className="p-4">
                <EmptyState title="No vehicles" description="Try clearing the search filter." />
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = item.vehicle.id === selectedVehicleId;
                return (
                  <button
                    key={item.vehicle.id}
                    type="button"
                    onClick={() => {
                      setSelectedVehicleId(item.vehicle.id);
                      setPlaybackIndex(0);
                      setIsPlaying(false);
                    }}
                    className={cn(
                      'w-full px-4 py-3 text-left transition-colors hover:bg-subtle/70',
                      isSelected && 'bg-brand-50/70 dark:bg-brand-950/40',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-ink">
                        {item.vehicle.plate}
                      </span>
                      <StatusBadge status={item.vehicle.status} />
                    </div>
                    <p className="mt-1 truncate text-xs text-muted">
                      {item.vehicle.driverName ?? 'Unassigned'} • {item.vehicle.make} {item.vehicle.model}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-brand-700 dark:text-brand-300">
                        {item.vehicle.telemetry.speedKmh} km/h
                      </span>
                      <span className="text-muted truncate max-w-[130px]">{item.etaLabel}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Map + Selected Vehicle Panel + Playback Slider */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          <div className="relative">
            <MapView
              markers={mapMarkers}
              routes={mapRoutes}
              geofences={geofences}
              heightClass="h-[460px] lg:h-[520px]"
              fitToMarkers={!playbackMode}
              onMarkerClick={(id) => {
                setSelectedVehicleId(id);
                setPlaybackIndex(0);
                setIsPlaying(false);
              }}
            />

            {/* Floating Selected Vehicle Telemetry Panel */}
            {selectedItem && (
              <div className="mt-3 lg:mt-0 lg:absolute lg:right-4 lg:top-4 lg:z-[400] lg:w-80 rounded-2xl border border-border bg-card/95 p-4 shadow-shell backdrop-blur-sm space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-mono text-sm font-bold text-ink">
                        {selectedItem.vehicle.plate}
                      </h2>
                      <StatusBadge status={selectedItem.vehicle.status} />
                    </div>
                    <p className="text-xs text-muted">
                      {selectedItem.vehicle.make} {selectedItem.vehicle.model}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVehicleId(null);
                      setPlaybackMode(false);
                      setIsPlaying(false);
                    }}
                    aria-label="Close vehicle panel"
                    className="rounded-lg p-1 text-muted hover:bg-subtle hover:text-ink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {selectedItem.activeShipment && (
                  <div className="rounded-xl bg-subtle/80 px-3 py-2 text-xs">
                    <p className="font-semibold text-brand-700 dark:text-brand-300">
                      {selectedItem.activeShipment.reference} •{' '}
                      {selectedItem.activeShipment.origin.city} →{' '}
                      {selectedItem.activeShipment.destination.city}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                      <Clock className="h-3 w-3" />
                      ETA: {selectedItem.etaLabel}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-subtle/60 p-2">
                    <Gauge className="mx-auto h-3.5 w-3.5 text-brand-600" />
                    <p className="mt-1 text-xs font-bold text-ink">
                      {activePlaybackPoint
                        ? activePlaybackPoint.speedKmh
                        : selectedItem.vehicle.telemetry.speedKmh}{' '}
                      km/h
                    </p>
                    <p className="text-[10px] text-muted">Speed</p>
                  </div>
                  <div className="rounded-xl bg-subtle/60 p-2">
                    <Fuel className="mx-auto h-3.5 w-3.5 text-lime-600" />
                    <p className="mt-1 text-xs font-bold text-ink">
                      {selectedItem.vehicle.telemetry.fuelLevelPct}%
                    </p>
                    <p className="text-[10px] text-muted">Fuel/SoC</p>
                  </div>
                  <div className="rounded-xl bg-subtle/60 p-2">
                    <Thermometer className="mx-auto h-3.5 w-3.5 text-amber-500" />
                    <p className="mt-1 text-xs font-bold text-ink">
                      {selectedItem.vehicle.telemetry.engineTempC}°C
                    </p>
                    <p className="text-[10px] text-muted">Engine</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPlaybackMode((p) => !p);
                      setIsPlaying(false);
                      setPlaybackIndex(0);
                    }}
                    className={
                      playbackMode
                        ? 'haulora-btn-lime py-1.5 text-xs flex-1'
                        : 'haulora-btn-secondary py-1.5 text-xs flex-1'
                    }
                  >
                    {playbackMode ? 'Exit Playback' : 'Route Playback'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/fleet/${selectedItem.vehicle.id}`)}
                    className="haulora-btn-primary py-1.5 text-xs"
                  >
                    Details
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Past Route Playback Slider Bar */}
          <div className="haulora-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={!selectedItem}
                  onClick={() => {
                    if (!playbackMode) setPlaybackMode(true);
                    setIsPlaying((p) => !p);
                  }}
                  aria-label={isPlaying ? 'Pause route playback' : 'Play route playback'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-white shadow-pill hover:bg-brand-700 disabled:opacity-40"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                </button>
                <button
                  type="button"
                  disabled={!selectedItem}
                  onClick={() => {
                    setIsPlaying(false);
                    setPlaybackIndex(0);
                  }}
                  aria-label="Reset playback"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-subtle text-ink hover:bg-brand-50 disabled:opacity-40"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Historical Route Playback{' '}
                    {selectedItem ? `— ${selectedItem.vehicle.plate}` : '(Select a vehicle)'}
                  </p>
                  <p className="text-[11px] text-muted">
                    {activePlaybackPoint
                      ? `${formatDateTime(activePlaybackPoint.timestamp)} • ${activePlaybackPoint.status} (${activePlaybackPoint.speedKmh} km/h)`
                      : 'Scrub slider or press Play to replay past GPS breadcrumbs.'}
                  </p>
                </div>
              </div>

              <span className="rounded-full bg-subtle px-2.5 py-1 font-mono text-xs font-semibold text-ink">
                Point {Math.min(playbackIndex + 1, Math.max(1, playbackTrack.length))} /{' '}
                {Math.max(1, playbackTrack.length)}
              </span>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <span className="text-[11px] font-medium text-muted">08:00</span>
              <input
                type="range"
                min={0}
                max={Math.max(0, playbackTrack.length - 1)}
                value={Math.min(playbackIndex, Math.max(0, playbackTrack.length - 1))}
                disabled={!selectedItem || playbackTrack.length === 0}
                onChange={(e) => {
                  setPlaybackMode(true);
                  setIsPlaying(false);
                  setPlaybackIndex(Number(e.target.value));
                }}
                aria-label="Route playback timeline slider"
                className="h-2 flex-1 cursor-pointer appearance-none rounded-full bg-subtle accent-brand-600"
              />
              <span className="text-[11px] font-medium text-muted">16:15</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
