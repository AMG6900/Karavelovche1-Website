// Интерактивна карта за транспорта (уеб). Стилът и библиотеката са същите като на livetransport.eu:
// MapLibre GL с векторни карти на OpenFreeMap.
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import type { Stop, Vehicle } from '../lib/transit';

const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const STOP_MIN_ZOOM = 13;

type Props = {
  center: { lat: number; lng: number };
  stops: Stop[];
  vehicles: Vehicle[];
  selectedStopId: string | null;
  onSelectStop: (stopId: string) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
};

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };

export function TransitMap({ center, stops, vehicles, selectedStopId, onSelectStop, onSelectVehicle }: Props) {
  const container = useRef<HTMLDivElement | null>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Последните обработчици се пазят в ref, за да не се пресъздава картата при всяка промяна.
  const handlers = useRef({ onSelectStop, onSelectVehicle });
  handlers.current = { onSelectStop, onSelectVehicle };
  const vehicleById = useRef(new Map<string, Vehicle>());

  useEffect(() => {
    if (!container.current || map.current) return;

    const instance = new maplibregl.Map({
      container: container.current,
      style: MAP_STYLE,
      center: [center.lng, center.lat],
      zoom: 13,
      attributionControl: { compact: true },
    });
    map.current = instance;
    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    instance.on('load', () => {
      instance.addSource('stops', { type: 'geojson', data: EMPTY });
      instance.addSource('vehicles', { type: 'geojson', data: EMPTY });

      instance.addLayer({
        id: 'stops',
        type: 'circle',
        source: 'stops',
        minzoom: STOP_MIN_ZOOM,
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 3, 16, 6],
          'circle-color': '#FFFFFF',
          'circle-stroke-color': '#0B0F13',
          'circle-stroke-width': 1.2,
        },
      });
      instance.addLayer({
        id: 'stops-selected',
        type: 'circle',
        source: 'stops',
        minzoom: STOP_MIN_ZOOM,
        filter: ['==', ['get', 'id'], '__none__'],
        paint: {
          'circle-radius': 8,
          'circle-color': '#008A47',
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 2,
        },
      });
      instance.addLayer({
        id: 'vehicles',
        type: 'circle',
        source: 'vehicles',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 15, 9],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#FFFFFF',
          'circle-stroke-width': 2,
        },
      });

      for (const layer of ['stops', 'stops-selected', 'vehicles']) {
        instance.on('mouseenter', layer, () => (instance.getCanvas().style.cursor = 'pointer'));
        instance.on('mouseleave', layer, () => (instance.getCanvas().style.cursor = ''));
      }

      instance.on('click', 'stops', (e) => {
        const id = e.features?.[0]?.properties?.id;
        if (typeof id === 'string') handlers.current.onSelectStop(id);
      });
      instance.on('click', 'vehicles', (e) => {
        const id = e.features?.[0]?.properties?.id;
        const vehicle = id ? vehicleById.current.get(String(id)) : undefined;
        if (vehicle) handlers.current.onSelectVehicle(vehicle);
      });

      setLoaded(true);
    });

    return () => {
      instance.remove();
      map.current = null;
      setLoaded(false);
    };
    // Картата се създава веднъж; центърът се сменя чрез flyTo в отделния ефект.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!map.current || !loaded) return;
    map.current.flyTo({ center: [center.lng, center.lat], zoom: 13, essential: true });
  }, [center.lat, center.lng, loaded]);

  const stopsData = useMemo<FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: stops.map((s) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
        properties: { id: s.id, name: s.name },
      })),
    }),
    [stops],
  );

  const vehiclesData = useMemo<FeatureCollection>(() => {
    vehicleById.current = new Map(vehicles.map((v) => [String(v.id), v]));
    return {
      type: 'FeatureCollection',
      features: vehicles.map((v) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [v.lng, v.lat] },
        properties: { id: String(v.id), color: v.color, line: v.line },
      })),
    };
  }, [vehicles]);

  useEffect(() => {
    if (!loaded || !map.current) return;
    (map.current.getSource('stops') as GeoJSONSource | undefined)?.setData(stopsData);
  }, [stopsData, loaded]);

  useEffect(() => {
    if (!loaded || !map.current) return;
    (map.current.getSource('vehicles') as GeoJSONSource | undefined)?.setData(vehiclesData);
  }, [vehiclesData, loaded]);

  useEffect(() => {
    if (!loaded || !map.current) return;
    map.current.setFilter('stops-selected', ['==', ['get', 'id'], selectedStopId ?? '__none__']);
  }, [selectedStopId, loaded]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div ref={container} style={{ width: '100%', height: '100%' }} aria-label="Карта на транспорта" />
    </div>
  );
}
