// Картата е уеб компонент (MapLibre). На телефон се показва списък на спирките и превозните средства.
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { Stop, Vehicle } from '../lib/transit';

type Props = {
  center: { lat: number; lng: number };
  stops: Stop[];
  vehicles: Vehicle[];
  selectedStopId: string | null;
  onSelectStop: (stopId: string) => void;
  onSelectVehicle: (vehicle: Vehicle) => void;
};

export function TransitMap({ stops, vehicles, selectedStopId, onSelectStop, onSelectVehicle }: Props) {
  return (
    <View className="flex-1 bg-white">
      <View className="border-b border-brand-border px-4 py-2">
        <Text className="text-xs text-brand-slate">
          Интерактивната карта работи в уеб версията (npm run web). Тук са спирките и превозните средства.
        </Text>
      </View>
      <ScrollView contentContainerClassName="gap-1 p-3">
        {vehicles.slice(0, 40).map((v) => (
          <Pressable
            key={`v-${v.id}`}
            accessibilityRole="button"
            onPress={() => onSelectVehicle(v)}
            className="flex-row items-center gap-3 rounded-full bg-brand-field px-4 py-2"
          >
            <View className="h-3 w-3 rounded-full" style={{ backgroundColor: v.color }} />
            <Text className="flex-1 text-sm text-brand-ink">
              {v.line} → {v.destination}
            </Text>
          </Pressable>
        ))}
        {stops.slice(0, 60).map((s) => (
          <Pressable
            key={`s-${s.id}`}
            accessibilityRole="button"
            onPress={() => onSelectStop(s.id)}
            className={selectedStopId === s.id ? 'rounded-full bg-brand-field px-4 py-2' : 'rounded-full px-4 py-2'}
          >
            <Text className="text-sm text-brand-ink">{s.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
