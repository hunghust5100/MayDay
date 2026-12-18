import { ChevronRight } from 'lucide-react-native';
import { Fragment, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { cn } from '@/shared/utils';

import { Icon } from '../icon/Icon';
import { Text } from '../text/Text';

export type WebBreadcrumbItem = {
  label: string;
  onPress?: () => void;
};

export type WebPageHeaderProps = {
  title: string;
  subtitle?: string;
  breadcrumbs?: readonly WebBreadcrumbItem[];
  /** Nhãn/pill phụ đặt cạnh tiêu đề H1. */
  badge?: ReactNode;
  /** Nhóm nút hành động (CTA) bên phải. */
  actions?: ReactNode;
  className?: string;
};

/** Header trang chuẩn Desktop Web: breadcrumb, tiêu đề H1 (24–26px), mô tả phụ và cụm nút hành động phải. */
export function WebPageHeader({
  title,
  subtitle,
  breadcrumbs,
  badge,
  actions,
  className,
}: WebPageHeaderProps) {
  return (
    <View className={cn('mb-6 gap-2.5', className)}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <View
          accessibilityRole="summary"
          className="flex-row flex-wrap items-center gap-1.5"
        >
          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;
            const clickable = Boolean(crumb.onPress) && !isLast;
            return (
              <Fragment key={`${crumb.label}-${index}`}>
                {index > 0 && <Icon as={ChevronRight} size={14} color="subtle" />}
                {clickable ? (
                  <Pressable
                    accessibilityRole="link"
                    onPress={crumb.onPress}
                    className="rounded-md px-1 py-0.5 hover:bg-primary-soft/60 active:opacity-75"
                  >
                    <Text variant="caption" weight="medium" tone="muted" className="hover:text-primary">
                      {crumb.label}
                    </Text>
                  </Pressable>
                ) : (
                  <Text
                    variant="caption"
                    weight={isLast ? 'semibold' : 'medium'}
                    tone={isLast ? 'default' : 'muted'}
                    className="px-0.5"
                  >
                    {crumb.label}
                  </Text>
                )}
              </Fragment>
            );
          })}
        </View>
      )}

      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="min-w-0 flex-1 gap-1">
          <View className="flex-row flex-wrap items-center gap-2.5">
            <Text
              accessibilityRole="header"
              className="font-sans-extrabold text-[25px] leading-[32px] tracking-[-0.45px] text-text"
            >
              {title}
            </Text>
            {badge}
          </View>
          {subtitle ? (
            <Text variant="caption" tone="muted" className="max-w-[720px] leading-[20px]">
              {subtitle}
            </Text>
          ) : null}
        </View>

        {actions ? (
          <View className="shrink-0 flex-row flex-wrap items-center gap-2.5">
            {actions}
          </View>
        ) : null}
      </View>
    </View>
  );
}
