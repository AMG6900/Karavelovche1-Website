import { Text, View } from 'react-native';
import { clsx } from 'clsx';

type Tone = 'neutral' | 'primary' | 'success' | 'warning';

// Баджове: градско зелено (primary), Soft Mint (успех), сиво (надпис).
const box: Record<Tone, string> = {
  neutral: 'bg-brand-neutral border-brand-border',
  primary: 'bg-brand-mint border-transparent',
  success: 'bg-brand-green border-transparent',
  warning: 'bg-brand-mint border-transparent',
};

const text: Record<Tone, string> = {
  neutral: 'text-brand-slate',
  primary: 'text-brand-green',
  success: 'text-white',
  warning: 'text-brand-green',
};

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return (
    <View className={clsx('self-start rounded-full border px-2.5 py-0.5', box[tone])}>
      <Text className={clsx('text-xs font-medium', text[tone])}>{label}</Text>
    </View>
  );
}