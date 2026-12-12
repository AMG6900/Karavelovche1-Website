import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import type { ComponentProps } from 'react';

export function IconBadge({ icon }: { icon: ComponentProps<typeof Ionicons>['name'] }) {
  return (
    <View className="h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-field">
      <Ionicons name={icon} size={22} color="#087443" />
    </View>
  );
}
