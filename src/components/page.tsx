import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { clsx } from 'clsx';

// Общ контейнер за екраните. Фонът е Neutral Light (#F8F9FA) от branding.md.
// На компютър съдържанието е центрирано и с ограничена ширина.
export function Page({ children, className, ...rest }: ScrollViewProps) {
  return (
    <ScrollView
      className="flex-1 bg-brand-neutral"
      contentContainerClassName="px-4 py-5"
      keyboardShouldPersistTaps="handled"
      {...rest}
    >
      <View className={clsx('w-full max-w-3xl self-center gap-4', className)}>{children}</View>
    </ScrollView>
  );
}