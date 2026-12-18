import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { shadowStyle } from '@/shared/theme';
import { cn } from '@/shared/utils';

import { Icon } from '../icon/Icon';
import { Text } from '../text/Text';
import { useWebEscape } from './useWebEscape';

const MODAL_MAX_WIDTH = {
  sm: 440,
  md: 580,
  lg: 760,
  xl: 960,
} as const;

export type WebModalSize = keyof typeof MODAL_MAX_WIDTH;

export type WebModalProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  size?: WebModalSize;
  children: ReactNode;
  /** Khung nút hành động cố định dưới đáy modal. */
  footer?: ReactNode;
  /** Cuộn phần thân khi nội dung dài (mặc định `true`). Đặt `false` nếu con tự quản lý cuộn. */
  scroll?: boolean;
  closeOnEsc?: boolean;
  closeOnBackdrop?: boolean;
  showCloseButton?: boolean;
  className?: string;
  bodyClassName?: string;
};

/** Modal trung tâm chuẩn Desktop Web (thay cho BottomSheet), hỗ trợ Esc & bấm nền mờ để đóng. */
export function WebModal({
  visible,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
  scroll = true,
  closeOnEsc = true,
  closeOnBackdrop = true,
  showCloseButton = true,
  className,
  bodyClassName,
}: WebModalProps) {
  useWebEscape(visible && closeOnEsc, onClose);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={closeOnEsc ? onClose : undefined}
    >
      <View className="flex-1 items-center justify-center p-6">
        <Pressable
          accessible={false}
          onPress={closeOnBackdrop ? onClose : undefined}
          className="absolute inset-0 bg-text/45"
        />

        <View
          accessibilityViewIsModal
          className={cn(
            'w-full shrink overflow-hidden rounded-[18px] border border-border bg-surface',
            className,
          )}
          style={[
            { maxWidth: MODAL_MAX_WIDTH[size], maxHeight: '88%' },
            shadowStyle.overlay,
          ]}
        >
          {(title || subtitle || showCloseButton) && (
            <View className="flex-row items-start justify-between gap-4 border-b border-border px-6 py-4">
              <View className="min-w-0 flex-1 gap-0.5">
                {title ? (
                  <Text variant="h2" accessibilityRole="header">
                    {title}
                  </Text>
                ) : null}
                {subtitle ? (
                  <Text variant="caption" tone="muted">
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              {showCloseButton && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng hộp thoại"
                  onPress={onClose}
                  className="-mr-1 -mt-0.5 h-9 w-9 shrink-0 items-center justify-center rounded-btn hover:bg-surface-2 active:opacity-75"
                >
                  <Icon as={X} size={18} color="muted" />
                </Pressable>
              )}
            </View>
          )}

          {scroll ? (
            <ScrollView
              className="shrink"
              contentContainerClassName={cn('p-6', bodyClassName)}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : (
            <View className={cn('min-h-0 shrink p-6', bodyClassName)}>{children}</View>
          )}

          {footer ? (
            <View className="flex-row flex-wrap items-center justify-end gap-2.5 border-t border-border bg-bg/60 px-6 py-4">
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
