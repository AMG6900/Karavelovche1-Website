import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Page } from '../components/page';
import { ScreenHeader } from '../components/screen-header';
import { Chip } from '../components/chip';
import { TransitMap } from '../components/transit-map';
import { TYPE_LABEL, delayMinutes, fetchCities, fetchDepartures, fetchNetwork, fetchVehicles, formatClock,
  type City, type Departure, type Network, type TransportType, type VehicleFeed } from '../lib/transit';
import { useApp } from '../lib/store';
import { updateVehicleMotion, VEHICLE_POLL_MS } from '../lib/transit-motion';

const STATUS: Record<VehicleFeed['status'], string> = {
  connecting: 'Свързване с позициите…', live: 'На живо', 'no-data': 'Няма активни позиции от източника',
  reconnecting: 'Повторно свързване…', error: 'Временно няма връзка с позициите',
  stale: 'Показани са последните получени позиции', unsupported: 'Източникът е променил формата на позициите',
};

function useForeground() {
  const [active, setActive] = useState(true);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const update = () => setActive(document.visibilityState === 'visible');
      update(); document.addEventListener('visibilitychange', update);
      return () => document.removeEventListener('visibilitychange', update);
    }
    const subscription = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);
  return active;
}

// Non-overlapping requests; abort on city/stop changes and pause in background tabs.
function poll(load: (signal: AbortSignal) => Promise<void>, interval: number) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const tick = async () => {
    try { await load(controller.signal); }
    finally { if (!controller.signal.aborted) timer = setTimeout(tick, interval); }
  };
  void tick();
  return () => { controller.abort(); clearTimeout(timer); };
}

function formatDelay(value: number | null) {
  const minutes = delayMinutes(value);
  return minutes === null ? 'По разписание' : minutes === 0 ? 'По график' : `${minutes > 0 ? '+' : ''}${minutes} мин`;
}

export default function TransportScreen() {
  const { profile } = useApp();
  const { width } = useWindowDimensions();
  const foreground = useForeground();
  const [cities, setCities] = useState<City[]>([]);
  const [citiesLoaded, setCitiesLoaded] = useState(false);
  const [cityId, setCityId] = useState<string | null>(null);
  const [network, setNetwork] = useState<Network | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [visibleTypes, setVisibleTypes] = useState<TransportType[] | null>(null);
  const [lineId, setLineId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [feed, setFeed] = useState<VehicleFeed | null>(null);
  const [stopId, setStopId] = useState<string | null>(null);
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [departures, setDepartures] = useState<Departure[] | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchCities(controller.signal).then(list => {
      if (controller.signal.aborted) return;
      setCities(list); setCitiesLoaded(true);
      const home = list.find(city => city.name === profile?.city) ?? list[0];
      setCityId(current => list.some(city => city.id === current) ? current : home?.id ?? null);
    }).catch(e => { if (!controller.signal.aborted) { setCitiesLoaded(true); setError(e.message); } });
    return () => controller.abort();
  }, [profile?.city, retry]);

  useEffect(() => {
    setNetwork(null); setFeed(null); setError(null); setVisibleTypes(null); setLineId(null);
    setStopId(null); setVehicleId(null); setDepartures(null); setBoardError(null); setQuery('');
  }, [cityId]);

  useEffect(() => {
    if (!cityId || !foreground) return;
    return poll(async signal => {
      try {
        const value = await fetchNetwork(cityId, signal);
        if (!signal.aborted) { setNetwork(value); setError(null); }
      } catch (e) { if (!signal.aborted) setError(e instanceof Error ? e.message : 'Каталогът не е достъпен.'); }
    }, 60_000);
  }, [cityId, foreground, retry]);

  useEffect(() => {
    if (!cityId || !foreground) return;
    return poll(async signal => {
      try {
        const value = await fetchVehicles(cityId, signal);
        if (!signal.aborted) setFeed(previous => ({ ...value, vehicles: updateVehicleMotion(previous?.vehicles ?? [], value.vehicles) }));
      } catch {
        if (!signal.aborted) setFeed(previous => ({ ...previous, status: 'error',
          updatedAt: previous?.updatedAt ?? null, vehicles: previous?.vehicles.map(vehicle => ({ ...vehicle, stale: true })) ?? [] }));
      }
    }, VEHICLE_POLL_MS);
  }, [cityId, foreground, retry]);

  useEffect(() => { setDepartures(null); setBoardError(null); }, [cityId, stopId]);
  useEffect(() => {
    if (!cityId || !stopId || !foreground) return;
    return poll(async signal => {
      try {
        const value = await fetchDepartures(cityId, stopId, signal);
        if (!signal.aborted) { setDepartures(value); setBoardError(null); }
      } catch (e) { if (!signal.aborted) setBoardError(e instanceof Error ? e.message : 'Таблото не е достъпно.'); }
    }, 15_000);
  }, [cityId, stopId, foreground, retry]);

  const types = network?.types ?? [];
  const activeTypes = visibleTypes ?? types;
  const routes = network?.routes ?? [];
  const city = cities.find(city => city.id === cityId);
  const stops = useMemo(() => (network?.stops ?? []).filter(stop =>
    Number.isFinite(stop.lat) && Number.isFinite(stop.lng) &&
    (!stop.types.length || stop.types.some(type => activeTypes.includes(type))) &&
    (!lineId || stop.routeIds.includes(lineId))), [network, activeTypes, lineId]);
  const vehicles = useMemo(() => (feed?.vehicles ?? []).filter(vehicle =>
    activeTypes.includes(vehicle.type) && (!lineId || vehicle.lineId === lineId)), [feed, activeTypes, lineId]);
  const foundStops = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('bg');
    return needle ? stops.filter(stop => `${stop.name} ${stop.code ?? ''}`.toLocaleLowerCase('bg').includes(needle)).slice(0, 20) : [];
  }, [query, stops]);
  const selectedStop = network?.stops.find(stop => stop.id === stopId);
  const selectedVehicle = feed?.vehicles.find(vehicle => vehicle.id === vehicleId);
  const selectedLine = routes.find(route => route.id === lineId);
  const center = useMemo(() => {
    if (city?.center) return { lat: city.center[0], lng: city.center[1] };
    const first = network?.stops[0];
    return first ? { lat: first.lat, lng: first.lng } : null;
  }, [city?.center, network?.city]);
  const selectStop = (id: string) => { setStopId(id); setVehicleId(null); setQuery(''); };
  const selectLine = (id: string | null) => { setLineId(id); setStopId(null); setVehicleId(null); };

  return (
    <Page className="max-w-6xl">
      <ScreenHeader title="Транспортна схема" subtitle="Спирки, линии и позиции на превозните средства" />
      <Text className="text-sm font-medium text-brand-slate">Град</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pb-1">
        {cities.map(value => <Chip key={value.id} label={value.name} selected={value.id === cityId} onPress={() => setCityId(value.id)} />)}
      </ScrollView>
      {citiesLoaded && !cities.length && !error ? <Text>Няма налични градове.</Text> : null}
      {types.length > 1 ? <View className="flex-row flex-wrap gap-2">
        {types.map(type => <Chip key={type} label={TYPE_LABEL[type]} selected={activeTypes.includes(type)} onPress={() => {
          setVisibleTypes(activeTypes.includes(type) ? activeTypes.filter(value => value !== type) : [...activeTypes, type]);
          selectLine(null);
        }} />)}
      </View> : null}
      {routes.length ? <View className="gap-2">
        <Text className="text-sm font-medium text-brand-slate">Линия</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pb-1">
          <Chip label="Всички линии" selected={!lineId} onPress={() => selectLine(null)} />
          {routes.filter(route => activeTypes.includes(route.type)).map(route => <Chip key={route.id}
            label={`${TYPE_LABEL[route.type]} ${route.name}`} selected={lineId === route.id} onPress={() => selectLine(route.id)} />)}
        </ScrollView>
      </View> : null}

      <View className="relative">
        <Input accessibilityLabel="Търсене на спирка" placeholder="Търси спирка по име или код" value={query}
          onChangeText={setQuery} className="w-full pl-10 pr-12" />
        <View className="pointer-events-none absolute bottom-0 left-3.5 top-0 justify-center">
          <Ionicons name="search" size={18} color="#4C6257" />
        </View>
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Изчисти търсенето" onPress={() => setQuery('')}
            className="absolute bottom-1 right-1 top-1 w-10 items-center justify-center rounded-lg web:hover:bg-brand-field">
            <Ionicons name="close" size={20} color="#4C6257" />
          </Pressable>
        ) : null}
      </View>
      {query.trim() ? <Card className="gap-1 p-2">
        {foundStops.length ? foundStops.map(stop => <Pressable key={stop.id} accessibilityRole="button"
          onPress={() => selectStop(stop.id)} className="rounded-2xl px-3 py-2 active:bg-brand-field">
          <Text className="text-base text-brand-ink">{stop.name}</Text>
          <Text className="text-xs text-brand-slate">{stop.code ? `Код ${stop.code} · ` : ''}{stop.routeIds.map(id => routes.find(route => route.id === id)?.name).filter(Boolean).join(', ')}</Text>
        </Pressable>) : <Text className="px-3 py-2 text-sm text-brand-slate">Няма намерени спирки за избраните филтри.</Text>}
      </Card> : null}

      <View className="flex-row flex-wrap items-center gap-2">
        {city ? <Badge label={city.name} tone="primary" /> : null}
        {network ? <Badge label={`${stops.length} спирки · ${lineId ? 1 : routes.length} линии`} tone="neutral" /> : null}
        <Badge label={feed ? STATUS[feed.status] : 'Свързване…'} tone={feed?.status === 'live' ? 'success' : 'neutral'} />
        {feed?.vehicles.length ? <Badge label={`${vehicles.length} превозни средства`} tone="neutral" /> : null}
      </View>
      {feed?.updatedAt ? <Text className="text-xs text-brand-slate">Последни данни от източника: {formatClock(feed.updatedAt)}</Text> : null}
      {selectedLine ? <Text className="text-sm text-brand-ink">Линия {selectedLine.name} · {selectedLine.longName}</Text> : null}
      {network?.catalogStatus === 'cached' ? <Text className="text-xs text-brand-slate">Показан е последният запазен каталог. Обновяването продължава във фонов режим.</Text> : null}
      {error ? <Card className="gap-3"><Text accessibilityRole="alert">{error}</Text><Button title="Опитай отново" variant="outline" onPress={() => setRetry(value => value + 1)} /></Card> : null}
      {network && !network.stops.length ? <Card><Text>Източникът още не предоставя спирки за този град.</Text></Card> : null}
      {feed?.status === 'no-data' ? <Text className="text-sm text-brand-slate">Източникът не подава активни позиции в момента. Спирките и разписанията остават достъпни.</Text> : null}
      <View className="overflow-hidden rounded-xl border border-brand-border bg-white" style={{ height: width >= 900 ? 600 : 460 }}>
        {network && center ? <TransitMap key={network.city} center={center} stops={stops} vehicles={vehicles}
          selectedStopId={stopId}
          onSelectStop={selectStop} onSelectVehicle={vehicle => { setVehicleId(vehicle.id); setStopId(null); }} /> :
          <View className="flex-1 items-center justify-center gap-3">
            {!error ? <ActivityIndicator color="#008A47" /> : null}
            <Text className="text-brand-slate">{error ? 'Картата ще се зареди след възстановяване на връзката.' : 'Зареждане на спирките…'}</Text>
          </View>}
      </View>

      {selectedStop ? <Card className="gap-3">
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1"><Text className="text-lg font-semibold text-brand-ink">{selectedStop.name}</Text>
            <Text className="text-sm text-brand-slate">{selectedStop.code ? `Код ${selectedStop.code} · ` : ''}Следващи заминавания</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Затвори спирката" onPress={() => setStopId(null)}><Ionicons name="close" size={24} /></Pressable>
        </View>
        {boardError ? <Text accessibilityRole="alert" className="text-sm text-red-700">{boardError} Таблото ще се обнови автоматично.</Text> : null}
        {departures === null && !boardError ? <Text>Зареждане на таблото…</Text> : null}
        {departures?.length === 0 ? <Text className="text-sm text-brand-slate">Няма предстоящи заминавания от тази спирка според източника.</Text> : null}
        {departures?.map((departure, index) => <DepartureRow key={`${departure.tripId}:${departure.scheduled}:${index}`} value={departure} />)}
      </Card> : null}

      {selectedVehicle ? <Card className="gap-2">
        <View className="flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-brand-ink">{TYPE_LABEL[selectedVehicle.type]} · Линия {selectedVehicle.line || 'без задача'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Затвори превозното средство" onPress={() => setVehicleId(null)}><Ionicons name="close" size={24} /></Pressable>
        </View>
        <Text className="text-base text-brand-ink">Към: {selectedVehicle.destination || 'няма подадена посока'}</Text>
        <Text className="text-sm text-brand-slate">{selectedVehicle.label || selectedVehicle.id}{selectedVehicle.brigade ? ` · бригада ${selectedVehicle.brigade}` : ''}</Text>
        <Text className="text-sm text-brand-slate">{formatDelay(selectedVehicle.delayMs)}</Text>
        {!selectedVehicle.stale ? <Text className="text-sm text-brand-slate">
          {selectedVehicle.speed == null ? 'Скоростта се изчислява' : `Около ${Math.round(selectedVehicle.speed)} км/ч`}
          {selectedVehicle.bearing == null ? '' : ` · ${['С', 'СИ', 'И', 'ЮИ', 'Ю', 'ЮЗ', 'З', 'СЗ'][Math.round(selectedVehicle.bearing / 45) % 8]}`}
        </Text> : null}
        {selectedVehicle.updatedAt ? <Text className="text-xs text-brand-slate">Позиция от {formatClock(selectedVehicle.updatedAt)}{selectedVehicle.stale ? ' · остаряла позиция' : ''}</Text> : null}
      </Card> : null}
      {vehicles.length ? <View className="gap-2"><Text className="font-medium text-brand-ink">Превозни средства на картата</Text>
        <ScrollView horizontal contentContainerClassName="gap-2 pb-1">{vehicles.slice(0, 30).map(vehicle =>
          <Chip key={vehicle.id} label={`${vehicle.line || TYPE_LABEL[vehicle.type]} · ${vehicle.label || vehicle.id}`} selected={vehicleId === vehicle.id}
            onPress={() => { setVehicleId(vehicle.id); setStopId(null); }} />)}</ScrollView>
      </View> : null}
      {cityId === 'sofia' ? <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('https://www.sofiatraffic.bg/bg/info-center/danni')}>
        <Text className="text-center text-xs text-brand-green">Позиции: ЦГМ / Столична община · Обновяване през 8 сек. · CC BY 4.0</Text>
      </Pressable> : null}
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`https://livetransport.eu/#/${encodeURIComponent(cityId ?? '')}`)}>
        <Text className="text-center text-xs text-brand-green">{cityId === 'sofia' ? 'Спирки, линии и табла: livetransport.eu' : 'Данни: livetransport.eu · Позиции през 8 секунди · Табла през 15 секунди'}</Text>
      </Pressable>
    </Page>
  );
}

function DepartureRow({ value }: { value: Departure }) {
  return <View className="flex-row items-center gap-3 rounded-2xl bg-brand-field px-3 py-3">
    <View className="min-w-[48px] items-center rounded-full px-2 py-1" style={{ backgroundColor: value.color }}>
      <Text className="font-bold text-white">{value.line || '—'}</Text>
    </View>
    <View className="flex-1"><Text className="text-base text-brand-ink">{value.destination || 'Няма подадена посока'}</Text>
      <Text className="text-xs text-brand-slate">{TYPE_LABEL[value.type]}{value.vehicle ? ` · ${value.vehicle}` : ''}{value.platform ? ` · перон ${value.platform}` : ''}{value.occupancy ? ` · ${value.occupancy}` : ''}</Text>
    </View>
    <View className="items-end gap-1"><Text className="text-base font-semibold text-brand-ink">{formatClock(value.actual)}</Text>
      <Badge label={value.cancelled ? 'Отменен' : formatDelay(value.delayMs)} tone={value.cancelled || (delayMinutes(value.delayMs) ?? 0) > 3 ? 'warning' : 'neutral'} />
    </View>
  </View>;
}
