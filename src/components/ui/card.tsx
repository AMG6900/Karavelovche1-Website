import { View, type ViewProps } from 'react-native';
import { cn } from '../../lib/utils';

export function Card({ className, ...props }: ViewProps) {
  return <View className={cn('rounded-xl border border-brand-border bg-card p-5', className)} {...props} />;
}
