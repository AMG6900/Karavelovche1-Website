import { View, type ViewProps } from 'react-native';
import { clsx } from 'clsx';

// Pure White (#FFFFFF) контейнер с Info Grey (#E5E7EB) рамка и меки ъгли.
export function Card({ className, ...rest }: ViewProps) {
  return <View className={clsx('rounded-xl border border-brand-border bg-white p-4', className)} {...rest} />;
}