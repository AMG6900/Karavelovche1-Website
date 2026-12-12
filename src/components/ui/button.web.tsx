import type { ButtonProps } from './types';
import { Button as ShadcnButton } from '../shadcn/button';
import { cn } from '../../lib/utils';

export function Button({
  title, variant = 'default', size = 'default', disabled, className,
  onPress, accessibilityLabel, pressed,
}: ButtonProps) {
  return (
    <ShadcnButton
      type="button"
      variant={variant}
      size={size}
      disabled={disabled}
      onClick={onPress}
      aria-label={accessibilityLabel}
      aria-pressed={pressed}
      className={cn(
        'h-auto min-w-0 whitespace-normal rounded-lg font-semibold',
        size === 'sm' ? 'min-h-9 text-sm' : 'min-h-12',
        className,
      )}
    >
      {title}
    </ShadcnButton>
  );
}
