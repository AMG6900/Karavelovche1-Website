import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cn } from '../../lib/utils';
import type { PanelDialogProps } from './types';

export function PanelDialog({ open, onClose, title, width = 'normal', children }: PanelDialogProps) {
  const { height } = useWindowDimensions();
  const sidebar = width === 'sidebar';

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <View className={cn('flex-1 bg-black/50', !sidebar && 'items-center justify-center p-4')}>
        <Pressable onPress={onClose} className="absolute inset-0" accessible={false} />
        <View
          accessibilityViewIsModal
          className={cn(
            'border border-brand-border bg-white',
            sidebar ? 'w-72 max-w-full flex-1' : 'w-full rounded-xl',
            width === 'wide' ? 'max-w-xl' : 'max-w-md',
          )}
          style={sidebar ? undefined : { maxHeight: height - 32 }}
        >
          <View className="flex-row items-center justify-between gap-3 border-b border-brand-border px-5 py-3">
            <Text className="flex-1 text-lg font-semibold text-brand-ink" accessibilityRole="header">{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Затвори" onPress={onClose} className="h-10 w-10 items-center justify-center rounded-lg active:bg-brand-field">
              <Ionicons name="close-outline" size={23} color="#14251E" />
            </Pressable>
          </View>
          {sidebar ? children : (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 p-5">
              {children}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}
