import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Modal, Pressable, View } from 'react-native';

// Частта от View, нужна за измерване на бутона, който отваря менюто.
export type Measurable = { measureInWindow: (callback: (x: number, y: number, w: number, h: number) => void) => void };

// Падащо меню, което е над всичко на екрана. Позицията се взима от бутона, който го отваря.
export function DropdownPanel({
  anchor,
  open,
  onClose,
  width,
  children,
}: {
  anchor: RefObject<Measurable | null>;
  open: boolean;
  onClose: () => void;
  width?: number;
  children: ReactNode;
}) {
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  useEffect(() => {
    if (open) anchor.current?.measureInWindow((x, y, w, h) => setBox({ x, y, w, h }));
  }, [open, anchor]);

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={{ flex: 1 }} onPress={onClose}>
        <View
          style={{
            position: 'absolute',
            left: box?.x ?? 0,
            top: box ? box.y + box.h + 6 : 0,
            width: width ?? box?.w ?? 0,
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#E5E7EB',
            overflow: 'hidden',
            shadowColor: '#000000',
            shadowOpacity: 0.15,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
            elevation: 12,
          }}
        >
          {children}
        </View>
      </Pressable>
    </Modal>
  );
}
