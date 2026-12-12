import { Text, View } from 'react-native';
import { cn } from '../../lib/utils';
import type { BadgeProps } from './types';

const badges = {
  neutral: { box: 'border-brand-border bg-white', text: 'text-brand-slate' },
  primary: { box: 'border-transparent bg-brand-field', text: 'text-brand-green' },
  success: { box: 'border-transparent bg-primary', text: 'text-white' },
  warning: { box: 'border-amber-200 bg-amber-50', text: 'text-amber-800' },
};

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  return (
    <View className={cn('self-start rounded-full border px-2.5 py-0.5', badges[tone].box)}>
      <Text className={cn('text-xs font-semibold', badges[tone].text)}>{label}</Text>
    </View>
  );
}
