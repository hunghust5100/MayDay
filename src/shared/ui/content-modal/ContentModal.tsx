import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { shadowStyle } from '@/shared/theme';

import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { IconButton } from '../icon-button/IconButton';
import { Text } from '../text/Text';

export type ContentModalProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
};

/** Opt-in centered overlay with no motion. Scrollable content belongs to the caller. */
export function ContentModal({ visible, onClose, title, children }: ContentModalProps) {
  const insets = useSafeAreaInsets();
  const { keyboardHeight } = useKeyboardHeight();
  const bottomPad = Platform.OS === 'android' && keyboardHeight > 0 ? keyboardHeight + 12 : Math.max(insets.bottom, 12);

  const sidePadLeft = Math.max(insets.left + 16, 20);
  const sidePadRight = Math.max(insets.right + 16, 20);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <View
          className="flex-1 items-center justify-center"
          style={{
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: bottomPad,
            paddingLeft: sidePadLeft,
            paddingRight: sidePadRight,
          }}>
          <Pressable accessibilityLabel="Đóng" onPress={onClose} className="absolute inset-0 bg-text/50" />
          <View testID="content-modal-panel" accessibilityViewIsModal className="w-full shrink rounded-card bg-surface p-4 roomy:p-5" style={[{ maxWidth: 480, maxHeight: '85%' }, shadowStyle.overlay]}>
            <View className="mb-2 flex-row items-center gap-2">
              <Text variant="h2" accessibilityRole="header" className="flex-1">{title}</Text>
              <IconButton icon={X} variant="ghost" accessibilityLabel="Đóng" onPress={onClose} />
            </View>
            <View className="shrink">{children}</View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
