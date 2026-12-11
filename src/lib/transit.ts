// Клиент към транспортния API на „е-Град“ (server/transit.js). Данните са от livetransport.eu.
import { API_URL } from './api';

export type TransportType = 'bus' | 'tram' | 'trolley' | 'metro' | 'train' | 'ferry' | 'aerial' | 'funicular' | 'night';

// center е [ширина, дължина] от източника; може да липсва.
export type City = { id: string; name: string; center: [number, number] | null };

export type Line = { id: string; name: string; longName: string; agency: string; type: TransportType; color: string };

export type Stop = { id: string; name: string; code: string | null; lat: number; lng: number; types: TransportType[]; routeIds: string[] };

export type Network = { city: string; routes: Line[]; stops: Stop[]; types: TransportType[] };

export type Departure = {
  tripId: string;
  line: string;
  type: TransportType;
  color: string;
  destination: string;
  scheduled: number;
  delayMs: number;
  actual: number;
  onTrip: boolean;
  cancelled: boolean;
  vehicle: string | null;
  occupancy: string | null;
};

export type Vehicle = {
  id: string;
  type: TransportType;
  label: string | null;
  lineId: string | null;
  line: string;
  color: string;
  brigade: string | null;
  destination: string;
  delayMs: number | null;
  lat: number;
  lng: number;
  bearing: number | null;
  speed: number | null;
  updatedAt: number | null;
};

export type VehicleFeed = {
  status: 'connecting' | 'live' | 'no-data' | 'reconnecting' | 'error';
  updatedAt: number | null;
  vehicles: Vehicle[];
};

export const TYPE_LABEL: Record<TransportType, string> = {
  bus: 'Автобус',
  tram: 'Трамвай',
  trolley: 'Тролейбус',
  metro: 'Метро',
  train: 'Влак',
  ferry: 'Ферибот',
  aerial: 'Въжена линия',
  funicular: 'Фуникльор',
  night: 'Нощен',
};

async function get<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`);
  } catch {
    throw new Error('Няма връзка със сървъра.');
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? 'Грешка при заявката.');
  return data;
}

export async function fetchCities(): Promise<City[]> {
  return (await get<{ cities: City[] }>('/api/transit/cities')).cities;
}

export function fetchNetwork(city: string) {
  return get<Network>(`/api/transit/${city}/network`);
}

export async function fetchDepartures(city: string, stopId: string): Promise<Departure[]> {
  return (await get<{ departures: Departure[] }>(`/api/transit/${city}/departures/${encodeURIComponent(stopId)}?limit=12`)).departures;
}

export function fetchVehicles(city: string) {
  return get<VehicleFeed>(`/api/transit/${city}/vehicles`);
}

// Закъснението в минути (отрицателно = по-рано).
export function delayMinutes(delayMs: number | null | undefined) {
  if (typeof delayMs !== 'number') return null;
  return Math.round(delayMs / 60000);
}

export function formatClock(ms: number) {
  return new Date(ms).toLocaleTimeString('bg-BG', { hour: '2-digit', minute: '2-digit' });
}
