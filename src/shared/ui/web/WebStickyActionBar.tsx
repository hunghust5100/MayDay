import type { ReactNode } from 'react';
import { Platform, View, type ViewStyle } from 'react-native';

import { shadowStyle } from '@/shared/theme';
import { cn } from '@/shared/utils';

import { Text } from '../text/Text';
import { useDesktopShell } from './desktop-shell-context';

export type WebActionBarStatusTone = 'success' | 'warning' | 'danger' | 'neutral';

export type WebStickyActionBarProps = {
  /** Nhãn trạng thái ngắn bên trái (VD: "Đã tự lưu lúc 14:20", "Có thay đổi chưa lưu"). */
  statusText?: string;
  /** Màu chấm tròn cạnh nhãn trạng thái. */
  statusTone?: WebActionBarStatusTone;
  /** Nội dung tùy biến bên trái (ghi đè hoặc hiển thị cùng `statusText`). */
  left?: ReactNode;
  /** Nhóm nút hành động bên phải (Bước trước / Lưu nháp / Bước tiếp / Hoàn tất). */
  children?: ReactNode;
  /** Alias cho `children` nếu muốn truyền tường minh theo slot. */
  right?: ReactNode;
  /**
   * - `sticky` (mặc định): dính đáy vùng cuộn (`position: sticky; bottom: 0`).
   * - `fixed`: cố định đáy viewport và tự dịch `left` theo chiều rộng Sidebar của `DesktopAppShell`.
   * - `static`: đặt trực tiếp ở footer ngoài vùng cuộn flex.
   */
  mode?: 'sticky' | 'fixed' | 'static';
  /** Giới hạn chiều rộng phần nội dung bên trong (VD: 1120 cho form/wizard). */
  maxWidth?: number;
  className?: string;
};

const DOT_TONE_CLASS: Record<WebActionBarStatusTone, string> = {
  success: 'bg-success-strong',
  warning: 'bg-warning',
  danger: 'bg-danger',
  neutral: 'bg-subtle',
};

/** Thanh hành động cố định dưới đáy cho form dài và wizard trên Desktop Web. */
export function WebStickyActionBar({
  statusText,
  statusTone = 'success',
  left,
  children,
  right,
  mode = 'sticky',
  maxWidth,
  className,
}: WebStickyActionBarProps) {
  const shell = useDesktopShell();
  const actionsContent = right ?? children;

  const positionStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? mode === 'fixed'
        ? ({
            position: 'fixed',
            left: shell.isInDesktopShell ? shell.sidebarWidth : 0,
            right: 0,
            bottom: 0,
            zIndex: 25,
            backdropFilter: 'blur(8px)',
          } as unknown as ViewStyle)
        : mode === 'sticky'
          ? ({
              position: 'sticky',
              bottom: 0,
              zIndex: 25,
              backdropFilter: 'blur(8px)',
            } as unknown as ViewStyle)
          : undefined
      : undefined;

  return (
    <View
      className={cn(
        'w-full border-t border-border bg-surface/95 px-4 py-2.5',
        className,
      )}
      style={[shadowStyle.card, positionStyle]}
    >
      <View
        className="w-full flex-row flex-wrap items-center justify-between gap-4 self-center"
        style={maxWidth ? { maxWidth } : undefined}
      >
        <View className="min-w-0 flex-row items-center gap-3">
          {statusText ? (
            <View className="flex-row items-center gap-2">
              <View className={cn('h-2 w-2 shrink-0 rounded-full', DOT_TONE_CLASS[statusTone])} />
              <Text variant="caption" weight="semibold" tone="muted">
                {statusText}
              </Text>
            </View>
          ) : null}
          {left}
        </View>

        {actionsContent ? (
          <View className="flex-row flex-wrap items-center gap-2.5">
            {actionsContent}
          </View>
        ) : null}
      </View>
    </View>
  );
}
