import { ScrollView, View, type ScrollViewProps } from 'react-native';
import { cn } from '../lib/utils';

export function Page({ children, className, ...props }: ScrollViewProps) {
  return (
    <ScrollView
      className="flex-1 bg-brand-neutral"
      contentContainerClassName="px-4 pb-20 pt-6 sm:px-7 md:pb-10 lg:px-10 lg:pt-9"
      keyboardShouldPersistTaps="handled"
      {...props}
    >
      <View className={cn('w-full max-w-5xl self-center gap-5', className)}>{children}</View>
    </ScrollView>
  );
}
