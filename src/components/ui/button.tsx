import { Pressable, Text } from 'react-native';
import { cn } from '../../lib/utils';
import type { ButtonProps } from './types';

const variants = {
  default: 'bg-primary active:opacity-90',
  outline: 'border border-input bg-white active:bg-accent',
  ghost: 'active:bg-accent',
};

export function Button({
  title, onPress, variant = 'default', size = 'default', disabled, className,
  accessibilityLabel, pressed,
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: pressed }}
      onPress={onPress}
      disabled={disabled}
      className={cn(
        'min-w-0 items-center justify-center rounded-lg',
        size === 'sm' ? 'min-h-9 px-3 py-1.5' : 'min-h-12 px-4 py-2.5',
        variants[variant],
        disabled && 'opacity-60',
        className,
      )}
    >
      <Text className={cn('text-center text-sm font-semibold', variant === 'default' ? 'text-white' : 'text-brand-ink')}>
        {title}
      </Text>
    </Pressable>
  );
}
