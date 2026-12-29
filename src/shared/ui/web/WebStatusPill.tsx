import { View } from 'react-native';

import { getRecordStatusMeta } from '@/shared/constants';
import type { MedicalRecordStatus, Tone } from '@/shared/types';
import { tv } from '@/shared/utils';

import { Text } from '../text/Text';

const statusPill = tv({
  slots: {
    base: 'max-w-full flex-row items-center gap-1.5 self-start rounded-full px-2 py-0.5',
    dot: 'h-1.5 w-1.5 shrink-0 rounded-full',
    label: 'min-w-0 shrink font-sans-semibold text-xs leading-[16px]',
  },
  variants: {
    size: {
      sm: {},
      md: {
        base: 'gap-2 px-2.5 py-1',
        dot: 'h-2 w-2',
        label: 'text-sm leading-[18px]',
      },
    },
    tone: {
      primary: { base: 'bg-primary-soft', dot: 'bg-primary', label: 'text-primary-strong' },
      success: { base: 'bg-success-soft', dot: 'bg-success-strong', label: 'text-success-strong' },
      info: { base: 'bg-info-soft', dot: 'bg-info-strong', label: 'text-info-strong' },
      warning: { base: 'bg-warning-soft', dot: 'bg-warning-strong', label: 'text-warning-strong' },
      danger: { base: 'bg-danger-soft', dot: 'bg-danger', label: 'text-danger-strong' },
      neutral: { base: 'bg-neutral-soft', dot: 'bg-neutral-strong', label: 'text-neutral-strong' },
    },
  },
  defaultVariants: {
    tone: 'neutral',
    size: 'sm',
  },
});

export type WebStatusPillProps = {
  label: string;
  tone?: Tone;
  size?: 'sm' | 'md';
  /** Hiển thị chấm tròn 6px phía trước nhãn (mặc định có). */
  dot?: boolean;
  className?: string;
};

/** Pill trạng thái cho Desktop Web: chấm tròn 6px, bo tròn 999px, dùng đúng 6 nhóm token trong tokens.js. */
export function WebStatusPill({
  label,
  tone = 'neutral',
  size = 'sm',
  dot = true,
  className,
}: WebStatusPillProps) {
  const styles = statusPill({ tone, size });
  return (
    <View accessibilityLabel={label} className={styles.base({ className })}>
      {dot && <View className={styles.dot()} />}
      <Text className={styles.label()} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Pill trạng thái hồ sơ bệnh án — tự động ánh xạ màu và nhãn tiếng Việt. */
export function WebRecordStatusPill({
  status,
  size = 'sm',
  className,
}: {
  status: MedicalRecordStatus | string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const { label, tone } = getRecordStatusMeta(status);
  return <WebStatusPill label={label} tone={tone} size={size} className={className} />;
}
