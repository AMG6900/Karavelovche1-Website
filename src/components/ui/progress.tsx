import { View } from 'react-native';

// Прогрес лента: градско зелено (#008A47) върху Info Grey (#E5E7EB).
export function Progress({ value, accessibilityLabel }: { value: number; accessibilityLabel?: string }) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      accessibilityLabel={accessibilityLabel}
      className="h-2 w-full overflow-hidden rounded-full bg-brand-border"
    >
      <View className="h-full rounded-full bg-brand-green" style={{ width: `${clamped}%` }} />
    </View>
  );
}