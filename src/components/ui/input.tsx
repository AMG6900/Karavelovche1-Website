import { TextInput, type TextInputProps } from 'react-native';
import { cn } from '../../lib/utils';

export function Input({ multiline, className, ...props }: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor="#4C6257"
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      className={cn(
        'min-w-0 rounded-lg border border-input bg-white px-3.5 text-base text-brand-ink',
        'focus:border-ring web:focus:outline-none web:focus:ring-2 web:focus:ring-ring/25',
        multiline ? 'min-h-28 py-3' : 'h-12',
        className,
      )}
      {...props}
    />
  );
}
