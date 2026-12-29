import type { ReactNode } from 'react';
import { Platform, View, type ViewStyle } from 'react-native';

import { cn } from '@/shared/utils';

export type WebDetailLayoutProps = {
  /** Cột nội dung chính (tự co giãn `flex-1`). */
  main: ReactNode;
  /** Cột phụ (tóm tắt, hành động, thông tin bổ trợ hoặc stepper). */
  aside: ReactNode;
  /** Chiều rộng cột phụ tính theo px (mặc định 340). */
  asideWidth?: number;
  /** Đặt cột phụ bên phải (mặc định) hoặc bên trái (VD: Master-Detail / Stepper). */
  asidePosition?: 'right' | 'left';
  /** Ghim cột phụ khi cuộn trên Desktop Web (mặc định `true`). */
  stickyAside?: boolean;
  /** Khoảng cách giữa 2 cột. */
  gap?: 'md' | 'lg';
  className?: string;
  mainClassName?: string;
  asideClassName?: string;
};

/** Bố cục 2 cột `main` + `aside` chuẩn Desktop Web. */
export function WebDetailLayout({
  main,
  aside,
  asideWidth = 340,
  asidePosition = 'right',
  stickyAside = true,
  gap = 'lg',
  className,
  mainClassName,
  asideClassName,
}: WebDetailLayoutProps) {
  const asideStyle: ViewStyle = {
    width: asideWidth,
    ...(Platform.OS === 'web' && stickyAside
      ? ({ position: 'sticky', top: 12 } as unknown as ViewStyle)
      : undefined),
  };

  const mainNode = <View className={cn('min-w-0 flex-1 gap-3.5', mainClassName)}>{main}</View>;
  const asideNode = (
    <View className={cn('shrink-0 gap-3', asideClassName)} style={asideStyle}>
      {aside}
    </View>
  );

  return (
    <View
      className={cn(
        'w-full flex-row items-start',
        gap === 'lg' ? 'gap-4' : 'gap-3',
        className,
      )}
    >
      {asidePosition === 'left' ? (
        <>
          {asideNode}
          {mainNode}
        </>
      ) : (
        <>
          {mainNode}
          {asideNode}
        </>
      )}
    </View>
  );
}
