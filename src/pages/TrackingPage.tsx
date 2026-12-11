import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  useCreateGeofence,
  useDeleteGeofence,
  useLiveTracking,
  useUpdateGeofence,
  useVehiclePlaybackHistory,
} from '@/features/tracking/hooks';
import {
  Clock,
  Crosshair,
  Edit3,
  ExternalLink,
  Fuel,
  Gauge,
  Globe,
  MapPin,
  Pause,
  Play,
  Plus,
  Radar,
  RotateCcw,
  Search,
  Thermometer,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  MapView,
  SkeletonChart,
  StatusBadge,
} from '@/components/shared';
import {
  GeofenceFormModal,
  type GeofenceFormValues,
} from '@/features/tracking/GeofenceFormModal';
import { CustomerPortalsPage } from '@/pages/CustomerPortalsPage';
import type { GeofenceInput } from '@/api/tracking';
import type { Geofence } from '@/types';
import { useCan } from '@/hooks/useCan';
import { useUIStore } from '@/stores/useUIStore';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

function formatRadius(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;
}

export function TrackingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManageGeofences = useCan('geofences:manage');
  const canViewPortals = useCan('transportations:view');
  const addToast = useUIStore((s) => s.addToast);

  const activeView: 'map' | 'portals' =
    canViewPortals && searchParams.get('tab') === 'portals' ? 'portals' : 'map';

  const setActiveView = (view: 'map' | 'portals') => {
    const next = new URLSearchParams(searchParams);
    if (view === 'portals') {
      next.set('tab', 'portals');
    } else {
      next.delete('tab');
    }
    setSearchParams(next, { replace: true });
  };

  const [region, setRegion] = useState<'ALL' | 'EU' | 'US'>('ALL');
  const [sidebarTab, setSidebarTab] = useState<'vehicles' | 'geofences'>('vehicles');
  const [search, setSearch] = useState('');
  const [showGeofences, setShowGeofences] = useState(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [selectedGeofenceId, setSelectedGeofenceId] = useState<string | null>(null);
  const [focusPoint, setFocusPoint] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    key?: string | number;
  } | null>(null);

  const [playbackMode, setPlaybackMode] = useState(false);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Geofence CRUD & interactive map-pick state
  const [geofenceModalOpen, setGeofenceModalOpen] = useState(false);
  const [editingGeofence, setEditingGeofence] = useState<Geofence | null>(null);
  const [deletingGeofence, setDeletingGeofence] = useState<Geofence | null>(null);
  const [pickingOnMap, setPickingOnMap] = useState(false);
  const [geofenceDraft, setGeofenceDraft] = useState<Partial<GeofenceFormValues> | null>(null);

  const query = useLiveTracking();
  const historyQuery = useVehiclePlaybackHistory(playbackMode ? selectedVehicleId : null);
  const createGeofenceMutation = useCreateGeofence();
  const updateGeofenceMutation = useUpdateGeofence();
  const deleteGeofenceMutation = useDeleteGeofence();

  const allItems = query.data?.vehicles ?? [];
  const allGeofences = query.data?.geofences ?? [];

  useEffect(() => {
    if (selectedVehicleId === null && allItems[0]?.vehicle.id && sidebarTab === 'vehicles') {
      setSelectedVehicleId(allItems[0].vehicle.id);
    }
  }, [selectedVehicleId, allItems, sidebarTab]);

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

  const filteredGeofences = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allGeofences.filter((g) => {
      if (region === 'EU' && g.lng <= -10) return false;
      if (region === 'US' && g.lng > -10) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.type.toLowerCase().includes(q)
      );
    });
  }, [allGeofences, region, search]);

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

  const openCreateGeofence = () => {
    setEditingGeofence(null);
    setGeofenceDraft(null);
    setPickingOnMap(false);
    createGeofenceMutation.reset();
    updateGeofenceMutation.reset();
    setGeofenceModalOpen(true);
  };

  const openEditGeofence = (gf: Geofence) => {
    setEditingGeofence(gf);
    setGeofenceDraft(null);
    setPickingOnMap(false);
    createGeofenceMutation.reset();
    updateGeofenceMutation.reset();
    setGeofenceModalOpen(true);
  };

  const handleSaveGeofence = (values: GeofenceInput) => {
    if (editingGeofence) {
      updateGeofenceMutation.mutate(
        { id: editingGeofence.id, input: values },
        {
          onSuccess: (updated) => {
            setGeofenceModalOpen(false);
            setEditingGeofence(null);
            setGeofenceDraft(null);
            setShowGeofences(true);
            setSelectedGeofenceId(updated.id);
            setFocusPoint({ lat: updated.lat, lng: updated.lng, zoom: 10, key: Date.now() });
            addToast({
              title: 'Geofence updated',
              description: `${updated.name} (${formatRadius(updated.radiusMeters)}) saved.`,
              variant: 'success',
            });
          },
          onError: (err) => {
            addToast({
              title: 'Failed to update geofence',
              description: err instanceof Error ? err.message : 'Check coordinates and retry.',
              variant: 'error',
            });
          },
        },
      );
      return;
    }

    createGeofenceMutation.mutate(values, {
      onSuccess: (created) => {
        setGeofenceModalOpen(false);
        setGeofenceDraft(null);
        setShowGeofences(true);
        setSidebarTab('geofences');
        setSelectedGeofenceId(created.id);
        setFocusPoint({ lat: created.lat, lng: created.lng, zoom: 10, key: Date.now() });
        addToast({
          title: 'Geofence created',
          description: `${created.name} (${formatRadius(created.radiusMeters)}) added to live map.`,
          variant: 'success',
        });
      },
      onError: (err) => {
        addToast({
          title: 'Failed to create geofence',
          description: err instanceof Error ? err.message : 'Check coordinates and retry.',
          variant: 'error',
        });
      },
    });
  };

  const handleDeleteGeofence = () => {
    if (!deletingGeofence) return;
    const name = deletingGeofence.name;
    deleteGeofenceMutation.mutate(deletingGeofence.id, {
      onSuccess: () => {
        if (selectedGeofenceId === deletingGeofence.id) {
          setSelectedGeofenceId(null);
        }
        setDeletingGeofence(null);
        addToast({
          title: 'Geofence removed',
          description: `${name} deleted from tracking zones.`,
          variant: 'info',
        });
      },
      onError: (err) => {
        addToast({
          title: 'Failed to delete geofence',
          description: err instanceof Error ? err.message : 'Unable to delete zone.',
          variant: 'error',
        });
      },
    });
  };

  if (activeView === 'map' && query.isLoading) {
    return <SkeletonChart heightClass="h-[620px]" />;
  }

  if (activeView === 'map' && (query.isError || !query.data)) {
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

  const mapGeofences = showGeofences
    ? filteredGeofences.map((g) => ({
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
      {/* Unified Tracking Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Live Tracking</h1>
            {activeView === 'map' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-lime-100 px-2.5 py-0.5 text-xs font-semibold text-lime-800 dark:bg-lime-950 dark:text-lime-300">
                <Radar className="h-3 w-3 animate-pulse" />
                {filteredItems.length} Units Online
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            {activeView === 'portals'
              ? 'Shareable customer tracking links, portal views, and automated email/SMS/webhook milestone alerts.'
              : 'Real-time GPS markers, corridor polylines, hub geofences, and historical route playback.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canViewPortals && (
            <div
              role="tablist"
              aria-label="Tracking views"
              className="inline-flex rounded-full border border-border bg-subtle p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeView === 'map'}
                onClick={() => setActiveView('map')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all',
                  activeView === 'map'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-muted hover:text-ink',
                )}
              >
                <Radar className="h-3.5 w-3.5" />
                Live Fleet Map
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeView === 'portals'}
                onClick={() => setActiveView('portals')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all',
                  activeView === 'portals'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-muted hover:text-ink',
                )}
              >
                <Globe className="h-3.5 w-3.5" />
                Customer Portals
              </button>
            </div>
          )}

          {activeView === 'portals' ? (
            <Link
              to="/track"
              target="_blank"
              rel="noopener noreferrer"
              className="haulora-btn-secondary py-1.5 text-xs"
            >
              <Globe className="h-3.5 w-3.5 text-brand-600" />
              Public Lookup (/track)
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <>
              <div className="inline-flex rounded-full border border-border bg-subtle p-1">
                {(['ALL', 'EU', 'US'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setRegion(r);
                      setFocusPoint(null);
                    }}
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
                  showGeofences &&
                    'border-brand-400 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300',
                )}
              >
                Geofences: {showGeofences ? 'ON' : 'OFF'}
              </button>

              {canManageGeofences && (
                <button
                  type="button"
                  onClick={openCreateGeofence}
                  className="haulora-btn-primary py-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Geofence
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {activeView === 'portals' ? (
        <CustomerPortalsPage embedded />
      ) : (
        <>
          {/* Main Split: Side Vehicles/Geofences List + Full Map & Playback Controls */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Side Panel */}
        <aside className="haulora-card flex flex-col overflow-hidden lg:col-span-4 xl:col-span-3 lg:h-[640px]">
          {/* Vehicles vs Geofences Tabs */}
          <div className="border-b border-border p-3 space-y-2.5">
            <div className="grid grid-cols-2 rounded-full bg-subtle p-1">
              <button
                type="button"
                onClick={() => setSidebarTab('vehicles')}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold transition-all',
                  sidebarTab === 'vehicles'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-muted hover:text-ink',
                )}
              >
                <Truck className="h-3.5 w-3.5" />
                Vehicles ({filteredItems.length})
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('geofences')}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold transition-all',
                  sidebarTab === 'geofences'
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-muted hover:text-ink',
                )}
              >
                <MapPin className="h-3.5 w-3.5" />
                Geofences ({filteredGeofences.length})
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  sidebarTab === 'vehicles'
                    ? 'Filter plate, driver, hub...'
                    : 'Filter geofence name, type...'
                }
                aria-label={
                  sidebarTab === 'vehicles' ? 'Filter tracked vehicles' : 'Filter geofences'
                }
                className="haulora-input rounded-full pl-9 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="scrollbar-thin flex-1 divide-y divide-border overflow-y-auto max-h-[320px] lg:max-h-none">
            {sidebarTab === 'vehicles' ? (
              filteredItems.length === 0 ? (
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
                        setSelectedGeofenceId(null);
                        setFocusPoint({
                          lat: item.vehicle.telemetry.lat,
                          lng: item.vehicle.telemetry.lng,
                          zoom: 8,
                          key: `veh-${item.vehicle.id}-${Date.now()}`,
                        });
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
                        {item.vehicle.driverName ?? 'Unassigned'} • {item.vehicle.make}{' '}
                        {item.vehicle.model}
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
              )
            ) : filteredGeofences.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No geofences"
                  description="Create circular depot, customer, or restricted zones."
                  action={
                    canManageGeofences ? (
                      <button
                        type="button"
                        onClick={openCreateGeofence}
                        className="haulora-btn-primary text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Geofence
                      </button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              filteredGeofences.map((gf) => {
                const isSelected = gf.id === selectedGeofenceId;
                return (
                  <div
                    key={gf.id}
                    onClick={() => {
                      setShowGeofences(true);
                      setSelectedGeofenceId(gf.id);
                      setFocusPoint({
                        lat: gf.lat,
                        lng: gf.lng,
                        zoom: gf.radiusMeters > 30000 ? 8 : 10,
                        key: `gf-${gf.id}-${Date.now()}`,
                      });
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setShowGeofences(true);
                        setSelectedGeofenceId(gf.id);
                        setFocusPoint({
                          lat: gf.lat,
                          lng: gf.lng,
                          zoom: gf.radiusMeters > 30000 ? 8 : 10,
                          key: `gf-${gf.id}-${Date.now()}`,
                        });
                      }
                    }}
                    className={cn(
                      'px-4 py-3 transition-colors cursor-pointer hover:bg-subtle/70',
                      isSelected && 'bg-brand-50/70 dark:bg-brand-950/40',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white dark:ring-slate-900"
                          style={{ backgroundColor: gf.color }}
                        />
                        <p className="truncate text-xs font-bold text-ink">{gf.name}</p>
                      </div>

                      {canManageGeofences && (
                        <div
                          className="flex items-center gap-0.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditGeofence(gf)}
                            aria-label={`Edit geofence ${gf.name}`}
                            className="rounded-lg p-1 text-muted transition-colors hover:bg-brand-50 hover:text-brand-700 dark:hover:bg-brand-950/60"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingGeofence(gf)}
                            aria-label={`Delete geofence ${gf.name}`}
                            className="rounded-lg p-1 text-muted transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span className="capitalize rounded-full border border-border bg-subtle px-2 py-0.5 font-medium text-ink">
                        {gf.type}
                      </span>
                      <span className="font-mono font-semibold text-brand-700 dark:text-brand-300">
                        r = {formatRadius(gf.radiusMeters)}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-muted">
                      {gf.lat.toFixed(4)}, {gf.lng.toFixed(4)}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Map + Selected Vehicle Panel + Playback Slider */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          <div className="relative">
            {/* Map-Pick Center Mode Banner */}
            {pickingOnMap && (
              <div className="absolute left-1/2 top-3 z-[450] -translate-x-1/2 flex items-center gap-2.5 rounded-full border border-brand-400 bg-brand-600 px-4 py-2 text-xs font-semibold text-white shadow-shell">
                <Crosshair className="h-4 w-4 animate-pulse" />
                <span>Click anywhere on the map to set the geofence center</span>
                <button
                  type="button"
                  onClick={() => {
                    setPickingOnMap(false);
                    setGeofenceModalOpen(true);
                  }}
                  className="ml-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px] hover:bg-white/30"
                >
                  Cancel
                </button>
              </div>
            )}

            <MapView
              markers={mapMarkers}
              routes={mapRoutes}
              geofences={mapGeofences}
              selectedGeofenceId={selectedGeofenceId}
              focusPoint={focusPoint}
              heightClass={cn(
                'h-[460px] lg:h-[520px]',
                pickingOnMap && '[&_.leaflet-container]:cursor-crosshair',
              )}
              fitToMarkers={!playbackMode && !pickingOnMap}
              onMarkerClick={(id) => {
                if (pickingOnMap) return;
                setSelectedVehicleId(id);
                setPlaybackIndex(0);
                setIsPlaying(false);
              }}
              onGeofenceClick={(id) => {
                if (pickingOnMap) return;
                setSelectedGeofenceId(id);
              }}
              onMapClick={
                pickingOnMap
                  ? (lat, lng) => {
                      setGeofenceDraft((prev) => ({ ...(prev ?? {}), lat, lng }));
                      setPickingOnMap(false);
                      setGeofenceModalOpen(true);
                    }
                  : undefined
              }
            />

            {/* Floating Selected Vehicle Telemetry Panel */}
            {selectedItem && !pickingOnMap && (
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

      {/* Create / Edit Geofence Modal */}
      <GeofenceFormModal
        open={geofenceModalOpen}
        onClose={() => {
          setGeofenceModalOpen(false);
          setEditingGeofence(null);
          setGeofenceDraft(null);
        }}
        geofence={editingGeofence}
        draftValues={geofenceDraft}
        selectedVehicleCoords={
          selectedItem
            ? {
                lat: selectedItem.vehicle.telemetry.lat,
                lng: selectedItem.vehicle.telemetry.lng,
                plate: selectedItem.vehicle.plate,
              }
            : null
        }
        submitting={createGeofenceMutation.isPending || updateGeofenceMutation.isPending}
        serverError={
          editingGeofence ? updateGeofenceMutation.error : createGeofenceMutation.error
        }
        onRequestMapPick={(currentDraft) => {
          setGeofenceDraft(currentDraft);
          setGeofenceModalOpen(false);
          setShowGeofences(true);
          setPickingOnMap(true);
        }}
        onSubmit={handleSaveGeofence}
      />

      {/* Delete Geofence Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingGeofence)}
        onClose={() => setDeletingGeofence(null)}
        onConfirm={handleDeleteGeofence}
        loading={deleteGeofenceMutation.isPending}
        title={`Delete Geofence "${deletingGeofence?.name ?? ''}"?`}
        description="This removes the circular geofence zone from the live tracking map."
        confirmLabel="Delete Geofence"
      />
        </>
      )}
    </div>
  );
}
