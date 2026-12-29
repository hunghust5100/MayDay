import { ArrowLeft, Check, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import {
  Button,
  Icon,
  ProgressBar,
  Text,
  WebDetailLayout,
  WebPageHeader,
  WebStatusPill,
  WebStickyActionBar,
  type WebActionBarStatusTone,
  WEB_PAGE_PADDING,
  type WebBreadcrumbItem,
} from '@/shared/ui';
import { cn } from '@/shared/utils';

export type IntakeWizardStepItem = {
  key: string;
  label: string;
  status: 'done' | 'active' | 'pending';
  onPress?: () => void;
};

export type IntakeWizardPrimaryAction = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'danger' | 'outline' | 'soft';
  icon?: LucideIcon;
  rightIcon?: LucideIcon;
};

export type IntakeWebWizardShellProps = {
  breadcrumbs?: readonly WebBreadcrumbItem[];
  title: string;
  subtitle?: string;
  stepLabel?: string;
  refTag?: string;
  progress?: number;
  steps?: readonly IntakeWizardStepItem[];
  headerActions?: ReactNode;
  aside?: ReactNode;
  asideWidth?: number;
  contentMaxWidth?: number;
  savedStatusText?: string | null;
  savedStatusTone?: WebActionBarStatusTone;
  actionBarLeft?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  backDisabled?: boolean;
  secondaryActions?: ReactNode;
  primaryAction?: IntakeWizardPrimaryAction;
  footerRight?: ReactNode;
  children: ReactNode;
};

/** Định dạng trạng thái tự lưu hiển thị ở WebStickyActionBar. */
export function formatSavedStatus(lastSavedAt: string | null): string {
  if (!lastSavedAt) return 'Đã tự lưu';
  const date = new Date(lastSavedAt);
  if (Number.isNaN(date.getTime())) return 'Đã tự lưu';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `Đã tự lưu · ${hh}:${mm}`;
}

/**
 * Khung Wizard Desktop Web dùng chung cho luồng Khai báo bệnh án & Tái khám:
 * - Header chuẩn WebPageHeader + thanh tiến độ bước con
 * - Vùng nội dung trung tâm (max-w-[840px] hoặc 2 cột với mini-map trái)
 * - WebStickyActionBar cố định đáy với badge "Đã tự lưu" & nút điều hướng.
 */
export function IntakeWebWizardShell({
  breadcrumbs,
  title,
  subtitle,
  stepLabel,
  refTag,
  progress,
  steps,
  headerActions,
  aside,
  asideWidth = 290,
  contentMaxWidth,
  savedStatusText = 'Đã tự lưu',
  savedStatusTone = 'success',
  actionBarLeft,
  onBack,
  backLabel = 'Quay lại',
  backDisabled,
  secondaryActions,
  primaryAction,
  footerRight,
  children,
}: IntakeWebWizardShellProps) {
  const maxWidth = contentMaxWidth ?? (aside ? undefined : 960);

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName={WEB_PAGE_PADDING}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          className={cn('w-full gap-4', maxWidth ? 'mx-auto' : '')}
          style={maxWidth ? { maxWidth } : undefined}
        >
          <View className="gap-3">
            <WebPageHeader
              breadcrumbs={breadcrumbs}
              title={title}
              subtitle={subtitle}
              badge={
                stepLabel || refTag ? (
                  <View className="flex-row flex-wrap items-center gap-2">
                    {stepLabel ? <WebStatusPill label={stepLabel} tone="primary" size="md" /> : null}
                    {refTag ? <WebStatusPill label={refTag} tone="neutral" size="md" dot={false} /> : null}
                  </View>
                ) : undefined
              }
              actions={headerActions}
              className="mb-0"
            />

            {typeof progress === 'number' ? (
              <ProgressBar value={progress} tone="primary" />
            ) : null}

            {steps && steps.length > 0 ? (
              <View className="flex-row flex-wrap gap-2.5 pt-1">
                {steps.map((step, idx) => {
                  const isDone = step.status === 'done';
                  const isActive = step.status === 'active';
                  const clickable = Boolean(step.onPress);

                  return (
                    <Pressable
                      key={step.key}
                      accessibilityRole={clickable ? 'button' : 'text'}
                      disabled={!clickable}
                      onPress={step.onPress}
                      className={cn(
                        'min-w-[180px] flex-1 flex-row items-center gap-2.5 rounded-card border-[1.5px] px-3.5 py-2.5',
                        isActive
                          ? 'border-primary bg-primary-soft/60'
                          : isDone
                            ? 'border-primary/40 bg-surface'
                            : 'border-border bg-surface/80',
                        clickable && 'active:opacity-80',
                      )}
                    >
                      <View
                        className={cn(
                          'h-6 w-6 shrink-0 items-center justify-center rounded-full',
                          isDone
                            ? 'bg-primary'
                            : isActive
                              ? 'border-[1.5px] border-primary bg-surface'
                              : 'bg-surface-2',
                        )}
                      >
                        {isDone ? (
                          <Icon as={Check} size={13} color="on-primary" />
                        ) : (
                          <Text
                            variant="tiny"
                            weight="bold"
                            tone={isActive ? 'primary' : 'muted'}
                          >
                            {idx + 1}
                          </Text>
                        )}
                      </View>
                      <Text
                        numberOfLines={1}
                        className={cn(
                          'min-w-0 flex-1 text-[14px]',
                          isActive
                            ? 'font-sans-bold text-primary-strong'
                            : isDone
                              ? 'font-sans-semibold text-text'
                              : 'font-sans-medium text-muted',
                        )}
                      >
                        {step.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          {aside ? (
            <WebDetailLayout
              asidePosition="left"
              asideWidth={asideWidth}
              aside={aside}
              main={children}
            />
          ) : (
            <View className="gap-5">{children}</View>
          )}
        </View>
      </ScrollView>

      <WebStickyActionBar
        mode="static"
        maxWidth={maxWidth}
        statusText={savedStatusText ?? undefined}
        statusTone={savedStatusTone}
        left={actionBarLeft}
      >
        {footerRight ?? (
          <>
            {onBack ? (
              <Button
                title={backLabel}
                variant="outline"
                size="sm"
                leftIcon={ArrowLeft}
                disabled={backDisabled}
                onPress={onBack}
              />
            ) : null}
            {secondaryActions}
            {primaryAction ? (
              <Button
                title={primaryAction.title}
                variant={primaryAction.variant ?? 'primary'}
                size="sm"
                leftIcon={primaryAction.icon}
                rightIcon={primaryAction.rightIcon}
                loading={primaryAction.loading}
                disabled={primaryAction.disabled}
                onPress={primaryAction.onPress}
              />
            ) : null}
          </>
        )}
      </WebStickyActionBar>
    </View>
  );
}
