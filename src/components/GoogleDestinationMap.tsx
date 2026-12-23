import { useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';
import { InteractiveMap } from './InteractiveMap.tsx';
import type { LanguageCode } from '../types/travel.ts';

interface GoogleDestinationMapProps {
  id: string;
  name: string;
  country: string;
  subtitle: string;
  latitude: number;
  longitude: number;
  language?: LanguageCode;
  heightClass?: string;
}

function CameraUpdater({
  latitude,
  longitude,
  zoom,
}: {
  latitude: number;
  longitude: number;
  zoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat: latitude, lng: longitude });
    map.setZoom(zoom);
  }, [map, latitude, longitude, zoom]);

  return null;
}

function DestinationMarkerWithInfo({
  name,
  country,
  subtitle,
  latitude,
  longitude,
}: {
  name: string;
  country: string;
  subtitle: string;
  latitude: number;
  longitude: number;
}) {
  const [infoOpen, setInfoOpen] = useState(true);
  const [markerRef, marker] = useAdvancedMarkerRef();

  useEffect(() => {
    setInfoOpen(true);
  }, [name, latitude, longitude]);

  const mapsExternalUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${name}, ${country}`
  )}`;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: latitude, lng: longitude }}
        title={`${name}, ${country}`}
        onClick={() => setInfoOpen(true)}
      >
        <Pin
          background="#0D9488"
          borderColor="#0B1F3A"
          glyphColor="#FFFFFF"
          scale={1.15}
        />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={240}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="p-0.5 text-[#0B1F3A]">
            <div className="font-semibold text-sm leading-tight">{name}</div>
            <div className="text-xs text-[#475569] mt-0.5">{subtitle}</div>
            <a
              href={mapsExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0D9488] hover:underline"
            >
              Open in Google Maps <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function GoogleDestinationMap({
  id,
  name,
  country,
  subtitle,
  latitude,
  longitude,
  language = 'en',
  heightClass = 'h-[300px]',
}: GoogleDestinationMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [mapError, setMapError] = useState(false);

  const mapsExternalUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${name}, ${country}`
  )}`;

  if (!apiKey || mapError) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-display font-bold text-[#0B1F3A]">
            <MapPin className="w-4 h-4 text-[#0D9488]" />
            Location Map
          </div>
          <a
            href={mapsExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#0D9488] hover:underline inline-flex items-center gap-1"
          >
            Open in Google Maps <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <InteractiveMap
          center={{ latitude, longitude }}
          markers={[
            {
              id,
              label: name,
              subtitle,
              type: 'destination',
              latitude,
              longitude,
            },
          ]}
          heightClass={heightClass}
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-display font-bold text-[#0B1F3A]">
          <MapPin className="w-4 h-4 text-[#0D9488]" />
          Google Maps Location · {name}
        </div>
        <a
          href={mapsExternalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-[#0D9488] hover:underline inline-flex items-center gap-1"
        >
          Open in Google Maps <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      <div
        className={`w-full ${heightClass} rounded-xl overflow-hidden border border-[#CBD5E1] bg-[#E2E8F0] relative`}
      >
        <APIProvider
          apiKey={apiKey}
          libraries={['marker']}
          language={language}
          onError={() => setMapError(true)}
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            defaultCenter={{ lat: latitude, lng: longitude }}
            defaultZoom={11}
            gestureHandling="greedy"
            mapTypeControl={true}
            streetViewControl={true}
            fullscreenControl={true}
            style={{ width: '100%', height: '100%' }}
          >
            <CameraUpdater latitude={latitude} longitude={longitude} zoom={11} />
            <DestinationMarkerWithInfo
              name={name}
              country={country}
              subtitle={subtitle}
              latitude={latitude}
              longitude={longitude}
            />
          </GoogleMap>
        </APIProvider>
      </div>
    </div>
  );
}
