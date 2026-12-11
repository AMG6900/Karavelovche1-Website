import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '../components/ui/badge';
import { Card } from '../components/ui/card';
import { Page } from '../components/page';
import { ScreenHeader } from '../components/screen-header';
import { Chip } from '../components/chip';
import { TransitMap } from '../components/transit-map';
import {
  TYPE_LABEL,
  delayMinutes,
  fetchCities,
  fetchDepartures,
  fetchNetwork,
  fetchVehicles,
  formatClock,
  type City,
  type Departure,
  type Network,
  type Stop,
  type TransportType,
  type Vehicle,
  type VehicleFeed,
} from '../lib/transit';
import { useApp } from '../lib/store';

const VEHICLE_POLL_MS = 10_000;
const BOARD_POLL_MS = 20_000;

const STATUS_TEXT: Record<VehicleFeed['status'], string> = {
  connecting: 'Свързване…',
  live: 'На живо',
  'no-data': 'Няма позиции в момента',
  reconnecting: 'Повторно свързване…',
  error: 'Грешка при връзката',
};

// Центърът на картата е медианата на спирките, така че картата да е в средата на града.
function centerOf(stops: Stop[]) {
  if (!stops.length) return { lat: 42.6977, lng: 23.3219 };
  const lats = stops.map((s) => s.lat).sort((a, b) => a - b);
  const lngs = stops.map((s) => s.lng).sort((a, b) => a - b);
  const mid = Math.floor(stops.length / 2);
  return { lat: lats[mid], lng: lngs[mid] };
}

function formatDelay(ms: number | null) {
  const m = delayMinutes(ms);
  if (m === null) return '';
  if (m === 0) return 'по график';
  return m > 0 ? `+${m} мин` : `${m} мин (по-рано)`;
}

export default function TransportScreen() {
  const { profile } = useApp();
  const { width } = useWindowDimensions();

  const [cities, setCities] = useState<City[]>([]);
  const [cityId, setCityId] = useState<string | null>(null);
  const [network, setNetwork] = useState<Network | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [visibleTypes, setVisibleTypes] = useState<TransportType[] | null>(null);
  const [query, setQuery] = useState('');
  const [feed, setFeed] = useState<VehicleFeed | null>(null);
  const [selectedStop, setSelectedStop] = useState<Stop | null>(null);
  const [departures, setDepartures] = useState<Departure[] | null>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);

  // Списък с градове; начален град е този от профила.
  useEffect(() => {
    fetchCities()
      .then((list) => {
        setCities(list);
        const home = list.find((c) => c.name === profile?.city) ?? list.find((c) => c.id === 'dobrich') ?? list[0];
        setCityId(home?.id ?? null);
      })
      .catch((e: Error) => setLoadError(e.message));
  }, [profile?.city]);

  // Каталогът на избрания град (линии и спирки).
  useEffect(() => {
    if (!cityId) return;
    setNetwork(null);
    setLoadError(null);
    setVisibleTypes(null);
    setSelectedStop(null);
    setSelectedVehicle(null);
    setDepartures(null);
    fetchNetwork(cityId)
      .then(setNetwork)
      .catch((e: Error) => setLoadError(e.message));
  }, [cityId]);

  // Позиции на превозните средства – на всеки 10 секунди.
  useEffect(() => {
    if (!cityId) return;
    let active = true;
    const load = () =>
      fetchVehicles(cityId)
        .then((f) => active && setFeed(f))
        .catch(() => active && setFeed({ status: 'error', updatedAt: null, vehicles: [] }));
    setFeed(null);
    load();
    const timer = setInterval(load, VEHICLE_POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [cityId]);

  // Табло на избраната спирка – на всеки 20 секунди.
  useEffect(() => {
    if (!cityId || !selectedStop) return;
    let active = true;
    const load = () =>
      fetchDepartures(cityId, selectedStop.id)
        .then((d) => active && setDepartures(d))
        .catch(() => active && setDepartures([]));
    setDepartures(null);
    load();
    const timer = setInterval(load, BOARD_POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [cityId, selectedStop]);

  const types = network?.types ?? [];
  const activeTypes = visibleTypes ?? types;
  const multiType = types.length > 1;

  const toggleType = (t: TransportType) => {
    setVisibleTypes(activeTypes.includes(t) ? activeTypes.filter((x) => x !== t) : [...activeTypes, t]);
  };

  const stops = useMemo(
    () =>
      network
        ? network.stops.filter(
            (s) =>
              Number.isFinite(s.lat) &&
              Number.isFinite(s.lng) &&
              s.types.some((t) => activeTypes.includes(t)),
          )
        : [],
    [network, activeTypes],
  );

  const vehicles = useMemo(
    () => (feed ? feed.vehicles.filter((v) => activeTypes.includes(v.type)) : []),
    [feed, activeTypes],
  );

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return stops.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 15);
  }, [query, stops]);

  const cityCenter = cities.find((c) => c.id === cityId)?.center;
  const center = useMemo(
    () => (cityCenter ? { lat: cityCenter[0], lng: cityCenter[1] } : centerOf(network?.stops ?? [])),
    [cityCenter, network],
  );
  const mapHeight = Platform.OS === 'web' ? (width >= 900 ? 560 : 460) : 360;
  const cityName = cities.find((c) => c.id === cityId)?.name ?? '';

  const pickStop = (stop: Stop) => {
    setSelectedVehicle(null);
    setSelectedStop(stop);
  };

  const pickVehicle = (vehicle: Vehicle) => {
    setSelectedStop(null);
    setSelectedVehicle(vehicle);
  };

  return (
    <Page>
      <ScreenHeader title="Транспортна схема" subtitle="Превозни средства и спирки в реално време" />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pb-1">
        {cities.map((c) => (
          <Chip key={c.id} label={c.name} selected={c.id === cityId} onPress={() => setCityId(c.id)} />
        ))}
      </ScrollView>

      {multiType ? (
        <View className="gap-2">
          <Text className="text-sm font-medium text-brand-slate">Какво да се вижда</Text>
          <View className="flex-row flex-wrap gap-2">
            {types.map((t) => (
              <Chip key={t} label={TYPE_LABEL[t]} selected={activeTypes.includes(t)} onPress={() => toggleType(t)} />
            ))}
          </View>
        </View>
      ) : null}

      <View className="flex-row items-center gap-2 rounded-full bg-brand-field px-4">
        <Ionicons name="search" size={18} color="#6B7280" />
        <TextInput
          accessibilityLabel="Търсене на спирка"
          placeholder="Търси спирка"
          placeholderTextColor="#6B7280"
          value={query}
          onChangeText={setQuery}
          className="h-11 flex-1 text-base text-brand-ink"
        />
      </View>
      {searchResults.length ? (
        <Card className="gap-1 p-2">
          {searchResults.map((s) => (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              onPress={() => {
                pickStop(s);
                setQuery('');
              }}
              className="rounded-full px-4 py-2 active:bg-brand-field"
            >
              <Text className="text-sm text-brand-ink">{s.name}</Text>
            </Pressable>
          ))}
        </Card>
      ) : null}

      <View className="flex-row flex-wrap items-center gap-2">
        {cityName ? <Badge label={cityName} tone="primary" /> : null}
        {feed ? (
          <Badge
            label={`${STATUS_TEXT[feed.status]}${feed.vehicles.length ? ` · ${vehicles.length} превозни средства` : ''}`}
            tone={feed.status === 'live' ? 'success' : 'neutral'}
          />
        ) : null}
        {network ? <Badge label={`${stops.length} спирки`} tone="neutral" /> : null}
      </View>

      {loadError ? (
        <Card>
          <Text className="text-base text-brand-ink">{loadError}</Text>
        </Card>
      ) : null}

      <View className="overflow-hidden rounded-3xl border border-brand-border bg-white" style={{ height: mapHeight }}>
        {network ? (
          <TransitMap
            center={center}
            stops={stops}
            vehicles={vehicles}
            selectedStopId={selectedStop?.id ?? null}
            onSelectStop={(id) => {
              const s = network.stops.find((x) => x.id === id);
              if (s) pickStop(s);
            }}
            onSelectVehicle={pickVehicle}
          />
        ) : (
          <View className="flex-1 items-center justify-center">
            <Text className="text-base text-brand-slate">Зареждане на картата…</Text>
          </View>
        )}
      </View>

      {selectedStop ? (
        <Card className="gap-3">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <Text className="text-lg font-semibold text-brand-ink">{selectedStop.name}</Text>
              {selectedStop.code ? <Text className="text-sm text-brand-slate">Код {selectedStop.code}</Text> : null}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Затвори" onPress={() => setSelectedStop(null)}>
              <Ionicons name="close" size={22} color="#0B0F13" />
            </Pressable>
          </View>

          {departures === null ? (
            <Text className="text-sm text-brand-slate">Зареждане на заминаванията…</Text>
          ) : departures.length === 0 ? (
            <Text className="text-sm text-brand-slate">Няма предстоящи заминавания.</Text>
          ) : (
            departures.map((d) => <DepartureRow key={`${d.tripId}-${d.scheduled}`} d={d} />)
          )}
        </Card>
      ) : null}

      {selectedVehicle ? (
        <Card className="gap-2">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <View className="h-4 w-4 rounded-full" style={{ backgroundColor: selectedVehicle.color }} />
              <Text className="text-lg font-semibold text-brand-ink">Линия {selectedVehicle.line}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Затвори" onPress={() => setSelectedVehicle(null)}>
              <Ionicons name="close" size={22} color="#0B0F13" />
            </Pressable>
          </View>
          <Text className="text-base text-brand-ink">Към: {selectedVehicle.destination || '—'}</Text>
          <Text className="text-sm text-brand-slate">
            {TYPE_LABEL[selectedVehicle.type]}
            {selectedVehicle.label ? ` · ${selectedVehicle.label}` : ''}
            {selectedVehicle.brigade ? ` · бригада ${selectedVehicle.brigade}` : ''}
          </Text>
          {delayMinutes(selectedVehicle.delayMs) !== null ? (
            <Text className="text-sm text-brand-slate">Закъснение: {formatDelay(selectedVehicle.delayMs)}</Text>
          ) : null}
          {selectedVehicle.updatedAt ? (
            <Text className="text-xs text-brand-slate">Обновено в {formatClock(selectedVehicle.updatedAt)}</Text>
          ) : null}
        </Card>
      ) : null}

      <Text className="text-center text-xs text-brand-slate">
        Данни за транспорта: livetransport.eu. Позициите се обновяват на всеки {VEHICLE_POLL_MS / 1000} секунди.
      </Text>
    </Page>
  );
}

function DepartureRow({ d }: { d: Departure }) {
  const minutes = delayMinutes(d.delayMs) ?? 0;
  const late = !d.cancelled && minutes > 3;
  return (
    <View className="flex-row items-center gap-3 rounded-2xl bg-brand-field px-3 py-2.5">
      <View className="min-w-[52px] items-center rounded-full px-2 py-1" style={{ backgroundColor: d.color }}>
        <Text className="text-sm font-bold text-white">{d.line}</Text>
      </View>
      <View className="flex-1">
        <Text className="text-base text-brand-ink" numberOfLines={1}>
          {d.destination || '—'}
        </Text>
        <Text className="text-xs text-brand-slate">
          {TYPE_LABEL[d.type]}
          {d.vehicle ? ` · ${d.vehicle}` : ''}
          {d.occupancy ? ` · ${d.occupancy}` : ''}
        </Text>
      </View>
      <View className="items-end gap-1">
        <Text className="text-base font-semibold text-brand-ink">{formatClock(d.actual)}</Text>
        {d.cancelled ? (
          <Badge label="Отменен" tone="warning" />
        ) : (
          <Badge label={formatDelay(d.delayMs) || 'по график'} tone={late ? 'warning' : 'success'} />
        )}
      </View>
    </View>
  );
}
