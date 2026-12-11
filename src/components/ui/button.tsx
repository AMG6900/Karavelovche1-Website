import { Pressable, Text, type PressableProps } from 'react-native';
import { clsx } from 'clsx';

type Variant = 'default' | 'outline' | 'ghost';

// Бутоните са с напълно закръглени краища (pill), както в полетата за търсене.
const container: Record<Variant, string> = {
  default: 'bg-brand-green active:opacity-90',
  outline: 'border border-brand-green bg-white active:bg-brand-mint',
  ghost: 'bg-brand-field active:bg-brand-border',
};

const label: Record<Variant, string> = {
  default: 'text-white',
  outline: 'text-brand-green',
  ghost: 'text-brand-ink',
};

type Props = PressableProps & {
  title: string;
  variant?: Variant;
  disabled?: boolean;
};

export function Button({ title, variant = 'default', disabled, className, ...rest }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      className={clsx(
        'h-12 items-center justify-center rounded-full px-6',
        container[variant],
        disabled && 'opacity-50',
        className,
      )}
      {...rest}
    >
      <Text className={clsx('text-base font-semibold', label[variant])}>{title}</Text>
    </Pressable>
  );
}
