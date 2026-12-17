import { View } from 'react-native';

import { getRecordStatusMeta } from '@/shared/constants';
import type { MedicalRecordStatus, Tone } from '@/shared/types';
import { tv } from '@/shared/utils';

import { Text } from '../text/Text';

const badge = tv({
  slots: {
    base: 'min-h-[26px] max-w-full flex-row items-center gap-1.5 self-start rounded-xl px-2.5 py-1',
    dot: 'h-1.5 w-1.5 shrink-0 rounded-full',
    label: 'min-w-0 shrink font-sans-semibold text-xs',
  },
  variants: {
    size: {
      sm: {},
      md: {
        base: 'min-h-[30px] gap-2 px-3 py-1',
        dot: 'h-2 w-2',
        label: 'font-sans-bold text-sm',
      },
    },
    tone: {
      neutral: { base: 'bg-neutral-soft', dot: 'bg-neutral-strong', label: 'text-neutral-strong' },
      primary: { base: 'bg-primary-soft', dot: 'bg-primary-strong', label: 'text-primary-strong' },
      success: { base: 'bg-success-soft', dot: 'bg-success-strong', label: 'text-success-strong' },
      warning: { base: 'bg-warning-soft', dot: 'bg-warning-strong', label: 'text-warning-strong' },
      danger: { base: 'bg-danger-soft', dot: 'bg-danger-strong', label: 'text-danger-strong' },
      info: { base: 'bg-info-soft', dot: 'bg-info-strong', label: 'text-info-strong' },
    },
  },
  defaultVariants: { tone: 'neutral', size: 'sm' },
});

export type BadgeProps = {
  label: string;
  tone?: Tone;
  size?: 'sm' | 'md';
  /** Chấm tròn phía trước nhãn (mặc định có). */
  dot?: boolean;
  className?: string;
};

export function Badge({ label, tone = 'neutral', size = 'sm', dot = true, className }: BadgeProps) {
  const styles = badge({ tone, size });
  return (
    <View className={styles.base({ className })}>
      {dot && <View className={styles.dot()} />}
      <Text className={styles.label()}>{label}</Text>
    </View>
  );
}

/** Nhãn trạng thái bệnh án — tự chọn màu và nhãn tiếng Việt. */
export function StatusBadge({ status, className }: { status: MedicalRecordStatus | string; className?: string }) {
  const { label, tone } = getRecordStatusMeta(status);
  return <Badge label={label} tone={tone} className={className} />;
}
