import { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapMarkerPoint {
  id: string;
  label: string;
  subtitle?: string;
  type: 'destination' | 'hotel' | 'attraction' | 'restaurant';
  latitude: number;
  longitude: number;
}

interface InteractiveMapProps {
  center: { latitude: number; longitude: number };
  markers: MapMarkerPoint[];
  drawRoute?: boolean;
  heightClass?: string;
}

const MARKER_COLORS: Record<MapMarkerPoint['type'], string> = {
  destination: '#0B1F3A',
  hotel: '#0284C7',
  attraction: '#0D9488',
  restaurant: '#D97706',
};

export function InteractiveMap({
  center,
  markers,
  drawRoute = false,
  heightClass = 'h-[400px]',
}: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [center.latitude, center.longitude],
      zoom: 12,
      scrollWheelZoom: false,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const validMarkers = markers.filter(
      (m) => Number.isFinite(m.latitude) && Number.isFinite(m.longitude),
    );

    const bounds: Array<[number, number]> = [];
    for (const m of validMarkers) {
      const color = MARKER_COLORS[m.type];
      const circle = L.circleMarker([m.latitude, m.longitude], {
        radius: m.type === 'destination' ? 10 : 7,
        fillColor: color,
        color: '#FFFFFF',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.92,
      });
      circle.bindPopup(
        `<div style="font-family:DM Sans,sans-serif;min-width:140px;">
          <div style="font-weight:700;color:#0B1F3A;font-size:13px;">${m.label.replace(/</g, '&lt;')}</div>
          ${m.subtitle ? `<div style="color:#475569;font-size:11.5px;margin-top:2px;">${m.subtitle.replace(/</g, '&lt;')}</div>` : ''}
          <div style="color:${color};font-size:10.5px;margin-top:4px;text-transform:capitalize;font-weight:600;">${m.type}</div>
        </div>`,
      );
      circle.addTo(group);
      bounds.push([m.latitude, m.longitude]);
    }

    if (drawRoute) {
      const routePoints = validMarkers
        .filter((m) => m.type === 'attraction')
        .map((m) => [m.latitude, m.longitude] as [number, number]);
      if (routePoints.length >= 2) {
        L.polyline(routePoints, {
          color: '#0D9488',
          weight: 2.5,
          dashArray: '6,6',
          opacity: 0.85,
        }).addTo(group);
      }
    }

    if (bounds.length >= 2) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    } else {
      map.setView([center.latitude, center.longitude], 12);
    }
  }, [center.latitude, center.longitude, markers, drawRoute]);

  return (
    <div className="w-full rounded-xl overflow-hidden border border-[#E2E8F0] bg-white">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#475569]">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#0B1F3A]" /> Destination
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#0284C7]" /> Hotels
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#0D9488]" /> Attractions & Route
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#D97706]" /> Restaurants
        </span>
      </div>
    </div>
  );
}
