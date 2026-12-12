import { Text, View } from 'react-native';

export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View className="mb-1 gap-2 border-b border-brand-border pb-6">
      <Text className="text-3xl font-bold tracking-tight text-brand-ink sm:text-4xl" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text className="max-w-2xl text-base leading-6 text-brand-slate">{subtitle}</Text> : null}
    </View>
  );
}
