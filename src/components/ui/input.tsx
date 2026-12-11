import { TextInput, type TextInputProps } from 'react-native';
import { clsx } from 'clsx';

// Полета в стила на търсачката: светъл фон, без рамка, силно закръглени краища.
export function Input({ multiline, className, ...rest }: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor="#6B7280"
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      className={clsx(
        'bg-brand-field px-5 text-base text-brand-ink',
        multiline ? 'min-h-28 rounded-3xl py-3.5' : 'h-12 rounded-full',
        className,
      )}
      {...rest}
    />
  );
}
