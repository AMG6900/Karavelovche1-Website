import type { TextInputProps } from 'react-native';
import { Input as ShadcnInput } from '../shadcn/input';
import { Textarea } from '../shadcn/textarea';
import { cn } from '../../lib/utils';

type InputProps = Pick<TextInputProps,
  'accessibilityLabel' | 'autoCapitalize' | 'autoComplete' | 'autoCorrect' | 'className' |
  'editable' | 'keyboardType' | 'maxLength' | 'multiline' | 'onChangeText' | 'placeholder' |
  'secureTextEntry' | 'textContentType' | 'value'
> & { onSubmitEditing?: () => void };

export function Input({
  accessibilityLabel, autoCapitalize, autoComplete, autoCorrect, className,
  editable, keyboardType, maxLength, multiline, onChangeText, onSubmitEditing,
  placeholder, secureTextEntry, value,
}: InputProps) {
  const inputMode = keyboardType === 'phone-pad' ? 'tel'
    : keyboardType === 'number-pad' ? 'numeric'
    : keyboardType === 'email-address' ? 'email' : undefined;
  const props = {
    'aria-label': accessibilityLabel,
    autoCapitalize,
    autoComplete,
    autoCorrect: autoCorrect === undefined ? undefined : autoCorrect ? 'on' : 'off',
    className: cn(
      'min-w-0 rounded-lg bg-white px-3.5 text-base shadow-none md:text-base',
      'focus-visible:ring-2 focus-visible:ring-ring/25 focus-visible:border-ring',
      multiline ? 'min-h-28 py-3' : 'h-12',
      className,
    ),
    inputMode,
    maxLength,
    placeholder,
    readOnly: editable === false,
    value,
  } as const;

  if (multiline) {
    return <Textarea {...props} onChange={(event) => onChangeText?.(event.currentTarget.value)} />;
  }
  return (
    <ShadcnInput
      {...props}
      type={secureTextEntry ? 'password' : inputMode === 'tel' ? 'tel' : 'text'}
      onChange={(event) => onChangeText?.(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing && onSubmitEditing) {
          event.preventDefault();
          onSubmitEditing();
        }
      }}
    />
  );
}
