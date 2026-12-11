import { Text, View } from 'react-native';

// Заглавие на секция по branding.md: H1 Bold #0B0F13, подзаглавие Dark Slate #111827.
export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View className="mb-5 gap-1">
      <Text className="text-2xl font-bold text-brand-ink" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text className="text-base text-brand-slate">{subtitle}</Text> : null}
    </View>
  );
}