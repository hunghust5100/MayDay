import { X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { shadowStyle } from '@/shared/theme';
import { cn } from '@/shared/utils';

import { Icon } from '../icon/Icon';
import { Text } from '../text/Text';
import { useWebEscape } from './useWebEscape';

const DRAWER_WIDTH = {
  sm: 400,
  md: 480,
  lg: 620,
  xl: 760,
} as const;

export type WebSideDrawerSize = keyof typeof DRAWER_WIDTH;

export type WebSideDrawerProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  size?: WebSideDrawerSize;
  children: ReactNode;
  /** Khung nút hành động cố định dưới đáy drawer. */
  footer?: ReactNode;
  /** Cuộn phần thân khi nội dung dài (mặc định `true`). */
  scroll?: boolean;
  closeOnEsc?: boolean;
  closeOnBackdrop?: boolean;
  showCloseButton?: boolean;
  className?: string;
  bodyClassName?: string;
};

/** Drawer trượt từ cạnh phải trên Desktop Web (dùng cho lọc nâng cao, xem nhanh, tạo/sửa phụ), hỗ trợ Esc & bấm nền mờ để đóng. */
export function WebSideDrawer({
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
}: WebSideDrawerProps) {
  useWebEscape(visible && closeOnEsc, onClose);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={closeOnEsc ? onClose : undefined}
    >
      <View className="flex-1 flex-row justify-end">
        <Pressable
          accessible={false}
          onPress={closeOnBackdrop ? onClose : undefined}
          className="absolute inset-0 bg-text/45"
        />

        <View
          accessibilityViewIsModal
          className={cn(
            'h-full border-l border-border bg-surface',
            className,
          )}
          style={[
            { width: DRAWER_WIDTH[size], maxWidth: '92%' },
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
                  accessibilityLabel="Đóng bảng bên"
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
              className="flex-1"
              contentContainerClassName={cn('p-6', bodyClassName)}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : (
            <View className={cn('min-h-0 flex-1 p-6', bodyClassName)}>{children}</View>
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
