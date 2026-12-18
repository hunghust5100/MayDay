import { AlertTriangle, CheckCircle2, Info } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

export type AlertBannerVariant = 'danger' | 'primary' | 'chronic';

export type AlertBannerCardProps = {
  variant: AlertBannerVariant;
  eyebrow?: string;
  title: string;
  description?: string;
  reasons?: string[];
  children?: ReactNode;
  className?: string;
};

/**
 * Khối cảnh báo / kết luận dùng thống nhất Phương án A (`danger` | `primary` | `chronic`).
 * Lưu ý: Biến thể `chronic` dùng `primary-strong` thay vì màu đen trên mockup để đồng bộ app.
 */
export function AlertBannerCard({
  variant,
  eyebrow,
  title,
  description,
  reasons,
  children,
  className,
}: AlertBannerCardProps) {
  const isDanger = variant === 'danger';
  const isChronic = variant === 'chronic';

  const containerClass = isDanger
    ? 'bg-danger border-danger'
    : isChronic
      ? 'bg-primary-strong border-primary-strong'
      : 'bg-primary border-primary';

  const BannerIcon = isDanger ? AlertTriangle : isChronic ? Info : CheckCircle2;

  return (
    <View className={cn('gap-3 rounded-card border p-4', containerClass, className)}>
      <View className="flex-row items-start gap-2.5">
        <View className="mt-0.5 shrink-0 rounded-full bg-white/15 p-1.5">
          <Icon as={BannerIcon} size={20} color="on-primary" />
        </View>
        <View className="min-w-0 flex-1 gap-1">
          {eyebrow ? (
            <Text variant="tiny" weight="bold" tone="inverse" className="uppercase tracking-[0.6px] opacity-85">
              {eyebrow}
            </Text>
          ) : null}
          <Text variant="h2" tone="inverse" className="text-[20px] leading-[27px]">
            {title}
          </Text>
          {description ? (
            <Text tone="inverse" className="text-[15px] leading-[22px] opacity-95">
              {description}
            </Text>
          ) : null}
        </View>
      </View>

      {reasons && reasons.length > 0 ? (
        <View className="gap-1.5 rounded-input bg-white/15 p-3">
          <Text variant="tiny" weight="bold" tone="inverse" className="uppercase tracking-[0.5px] opacity-90">
            Căn cứ cảnh báo
          </Text>
          {reasons.map((reason, idx) => (
            <View key={`${reason}-${idx}`} className="flex-row items-start gap-2">
              <Text tone="inverse" weight="bold">
                •
              </Text>
              <Text tone="inverse" className="flex-1 text-[14px] leading-[20px]">
                {reason}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {children}
    </View>
  );
}
