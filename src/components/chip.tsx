import { Pressable, Text } from 'react-native';
import { clsx } from 'clsx';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

// Филтри по branding.md: активен чип е градско зелено, неактивен — бял със сива рамка.
export function Chip({ label, selected, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={clsx(
        'rounded-full border px-3.5 py-2',
        selected ? 'border-brand-green bg-brand-green' : 'border-brand-border bg-white',
      )}
    >
      <Text className={clsx('text-sm font-medium', selected ? 'text-white' : 'text-brand-slate')}>{label}</Text>
    </Pressable>
  );
}