import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import type { ComponentProps } from 'react';
import { clsx } from 'clsx';
import { useApp } from '../lib/store';

// Кръгла икона-плочка за каталога услуги: Soft Mint (#E6F4EA) фон, градско зелено икона.
export function IconBadge({
  icon,
  tone = 'green',
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  tone?: 'green' | 'white';
}) {
  return (
    <View className="h-11 w-11 items-center justify-center rounded-full bg-brand-mint">
      <Ionicons name={icon} size={22} color="#008A47" />
    </View>
  );
}