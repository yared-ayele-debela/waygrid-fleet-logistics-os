import { useEffect, useMemo } from 'react';
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { cn } from '@/lib/cn';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
  status?: string;
  speedKmh?: number;
  eta?: string;
  selected?: boolean;
}

export interface MapRouteLine {
  id: string;
  positions: Array<[number, number]>;
  color?: string;
  dashed?: boolean;
}

export interface MapGeofenceCircle {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  color?: string;
}

export interface MapViewProps {
  markers: MapMarkerItem[];
  routes?: MapRouteLine[];
  geofences?: MapGeofenceCircle[];
  selectedGeofenceId?: string | null;
  center?: [number, number];
  zoom?: number;
  focusPoint?: { lat: number; lng: number; zoom?: number; key?: string | number } | null;
  heightClass?: string;
  onMarkerClick?: (id: string) => void;
  onGeofenceClick?: (id: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
  fitToMarkers?: boolean;
  className?: string;
}

function getMarkerColor(status?: string): string {
  switch (status) {
    case 'active':
    case 'delivered':
    case 'available':
      return '#84CC16';
    case 'in_transit':
    case 'en_route':
    case 'driving':
      return '#7C3AED';
    case 'loading':
    case 'scheduled':
      return '#0EA5E9';
    case 'maintenance':
    case 'idle':
      return '#F59E0B';
    case 'delayed':
    case 'out_of_service':
      return '#EF4444';
    default:
      return '#7C3AED';
  }
}

function createTruckIcon(status?: string, selected = false): L.DivIcon {
  const fill = getMarkerColor(status);
  const ring = selected ? 'box-shadow:0 0 0 5px rgba(124,58,237,0.35);transform:scale(1.15);' : '';
  return L.divIcon({
    className: 'haulora-map-marker',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${fill};border:3px solid #ffffff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(15,23,42,0.3);${ring}">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/>
        <path d="M15 18H9"/>
        <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/>
        <circle cx="17" cy="18" r="2"/>
        <circle cx="7" cy="18" r="2"/>
      </svg>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

function FitBoundsController({
  markers,
  enabled,
}: {
  markers: MapMarkerItem[];
  enabled: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    if (!enabled || markers.length === 0) return;
    if (markers.length === 1) {
      map.setView([markers[0].lat, markers[0].lng], 9, { animate: true });
      return;
    }
    const bounds = L.latLngBounds(markers.map((m) => [m.lat, m.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 11 });
  }, [map, markers, enabled]);

  return null;
}

function FocusPointController({
  focusPoint,
}: {
  focusPoint?: { lat: number; lng: number; zoom?: number; key?: string | number } | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!focusPoint) return;
    map.flyTo([focusPoint.lat, focusPoint.lng], focusPoint.zoom ?? 10, {
      duration: 0.7,
    });
  }, [map, focusPoint]);

  return null;
}

function MapClickListener({
  onMapClick,
}: {
  onMapClick?: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click: (e) => {
      onMapClick?.(
        Number(e.latlng.lat.toFixed(5)),
        Number(e.latlng.lng.toFixed(5)),
      );
    },
  });
  return null;
}

export function MapView({
  markers,
  routes = [],
  geofences = [],
  selectedGeofenceId = null,
  center = [50.1109, 8.6821],
  zoom = 5,
  focusPoint = null,
  heightClass = 'h-80',
  onMarkerClick,
  onGeofenceClick,
  onMapClick,
  fitToMarkers = true,
  className,
}: MapViewProps) {
  const iconCache = useMemo(() => {
    const map = new Map<string, L.DivIcon>();
    for (const marker of markers) {
      const key = `${marker.status ?? 'default'}-${marker.selected ? '1' : '0'}`;
      if (!map.has(key)) {
        map.set(key, createTruckIcon(marker.status, Boolean(marker.selected)));
      }
    }
    return map;
  }, [markers]);

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-border bg-subtle',
        heightClass,
        className,
      )}
    >
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitBoundsController markers={markers} enabled={fitToMarkers && !focusPoint} />
        <FocusPointController focusPoint={focusPoint} />
        {onMapClick && <MapClickListener onMapClick={onMapClick} />}

        {geofences.map((gf) => {
          const isSelected = gf.id === selectedGeofenceId;
          return (
            <Circle
              key={gf.id}
              center={[gf.lat, gf.lng]}
              radius={gf.radiusMeters}
              eventHandlers={{
                click: () => onGeofenceClick?.(gf.id),
              }}
              pathOptions={{
                color: gf.color ?? '#7C3AED',
                fillColor: gf.color ?? '#7C3AED',
                fillOpacity: isSelected ? 0.28 : 0.14,
                weight: isSelected ? 2.8 : 1.5,
              }}
            >
              <Popup>
                <div className="text-xs">
                  <p className="font-semibold">{gf.name}</p>
                  <p className="opacity-75">
                    Radius:{' '}
                    {gf.radiusMeters >= 1000
                      ? `${(gf.radiusMeters / 1000).toFixed(1)} km`
                      : `${gf.radiusMeters} m`}
                  </p>
                </div>
              </Popup>
            </Circle>
          );
        })}

        {routes.map((route) => (
          <Polyline
            key={route.id}
            positions={route.positions}
            pathOptions={{
              color: route.color ?? '#7C3AED',
              weight: 3,
              opacity: 0.85,
              dashArray: route.dashed ? '6 6' : undefined,
            }}
          />
        ))}

        {markers.map((marker) => {
          const iconKey = `${marker.status ?? 'default'}-${marker.selected ? '1' : '0'}`;
          const icon = iconCache.get(iconKey) ?? createTruckIcon(marker.status, marker.selected);
          return (
            <Marker
              key={marker.id}
              position={[marker.lat, marker.lng]}
              icon={icon}
              eventHandlers={{
                click: () => onMarkerClick?.(marker.id),
              }}
            >
              <Popup>
                <div className="min-w-[150px] space-y-1 text-xs">
                  <p className="font-bold">{marker.label}</p>
                  {marker.sublabel && <p className="opacity-80">{marker.sublabel}</p>}
                  {typeof marker.speedKmh === 'number' && (
                    <p className="font-medium text-brand-600 dark:text-brand-300">
                      Speed: {marker.speedKmh} km/h
                    </p>
                  )}
                  {marker.eta && <p className="opacity-75">ETA: {marker.eta}</p>}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
