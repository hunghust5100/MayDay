import { StatusBar } from 'expo-status-bar';
import {
  Activity,
  ArrowLeft,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react-native';
import { useContext, useId, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { APP_NAME } from '@/shared/constants';
import { colors, shadowStyle } from '@/shared/theme';
import { Divider, Icon, ScreenNoticeContext, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

type LoginWebLayoutProps = {
  title: string;
  subtitle?: string;
  badgeLabel?: string;
  size?: 'default' | 'wide';
  backAction?: { label: string; onPress: () => void };
  heroTitle?: string;
  heroSubtitle?: string;
  cardClassName?: string;
  children: ReactNode;
  footer?: ReactNode;
};

type HighlightItem = {
  icon: LucideIcon;
  role: string;
  description: string;
};

const HIGHLIGHTS: readonly HighlightItem[] = [
  {
    icon: Activity,
    role: 'Bệnh nhân',
    description: 'Khai báo bệnh án, chấm điểm UAS7 hằng ngày và lưu ảnh tiến triển tổn thương.',
  },
  {
    icon: Stethoscope,
    role: 'Bác sĩ',
    description: 'Tiếp nhận hồ sơ, đánh giá lâm sàng, kê đơn thuốc và hẹn tái khám.',
  },
  {
    icon: ShieldCheck,
    role: 'Quản trị',
    description: 'Quản lý cơ sở khám, phân quyền nhân sự và thiết kế mẫu phiếu khám động.',
  },
];

function BrandBackdrop() {
  const gradientId = useId();

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 600 900"
      preserveAspectRatio="xMidYMid slice"
      style={StyleSheet.absoluteFill}
    >
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor={colors.primary.strong} />
          <Stop offset="55%" stopColor={colors.primary.DEFAULT} />
          <Stop offset="100%" stopColor="#0A7C71" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="600" height="900" fill={`url(#${gradientId})`} />
      <Circle cx="520" cy="110" r="190" fill="#FFFFFF" fillOpacity={0.055} />
      <Circle cx="70" cy="790" r="220" fill="#FFFFFF" fillOpacity={0.05} />
      <Path
        d="M0 540 C 160 470, 340 620, 600 520 L 600 900 L 0 900 Z"
        fill="#FFFFFF"
        fillOpacity={0.045}
      />
      <Path
        d="M0 660 C 190 600, 380 730, 600 640 L 600 900 L 0 900 Z"
        fill="#FFFFFF"
        fillOpacity={0.05}
      />
    </Svg>
  );
}

/** Khung xác thực Split-Screen 2 cột dành riêng cho Desktop Web. */
export function LoginWebLayout({
  title,
  subtitle,
  badgeLabel = 'Cổng đăng nhập',
  size = 'default',
  backAction,
  heroTitle = 'Theo dõi triệu chứng & quản lý bệnh án tập trung',
  heroSubtitle = 'Kết nối xuyên suốt giữa bệnh nhân, bác sĩ lâm sàng và quản trị cơ sở y tế trên một nền tảng thống nhất.',
  cardClassName,
  children,
  footer,
}: LoginWebLayoutProps) {
  const notice = useContext(ScreenNoticeContext);
  const isWide = size === 'wide';

  return (
    <View className="flex-1 bg-bg">
      <StatusBar style="dark" />
      {notice}
      <View className="flex-1 flex-row">
        {/* Cột trái — Hero nhận diện thương hiệu */}
        <View
          className={cn(
            'overflow-hidden bg-primary',
            isWide
              ? 'w-[40%] min-w-[360px] max-w-[540px]'
              : 'w-[46%] min-w-[420px] max-w-[640px]',
          )}
        >
          <BrandBackdrop />
          <ScrollView
            className="flex-1"
            contentContainerClassName="grow justify-between px-10 py-11 xl:px-14"
            showsVerticalScrollIndicator={false}
          >
            <View className="flex-row items-center gap-3">
              <View className="h-11 w-11 items-center justify-center rounded-input border border-white/25 bg-white/15">
                <Icon as={HeartPulse} size={24} color="on-primary" />
              </View>
              <View>
                <Text variant="h2" tone="inverse" className="tracking-[-0.3px]">
                  {APP_NAME}
                </Text>
                <Text variant="tiny" tone="inverse" className="opacity-80">
                  Quản lý &amp; theo dõi mày đay
                </Text>
              </View>
            </View>

            <View className="my-8 gap-6">
              <View className="gap-3">
                <Text variant="display" tone="inverse" className="leading-[42px]">
                  {heroTitle}
                </Text>
                <Text variant="body-lg" tone="inverse" className="leading-[25px] opacity-85">
                  {heroSubtitle}
                </Text>
              </View>

              <View className="gap-3">
                {HIGHLIGHTS.map((item) => (
                  <View
                    key={item.role}
                    className="flex-row items-start gap-3.5 rounded-card border border-white/15 bg-white/10 p-4"
                  >
                    <View className="mt-0.5 h-9 w-9 shrink-0 items-center justify-center rounded-input bg-white/15">
                      <Icon as={item.icon} size={18} color="on-primary" />
                    </View>
                    <View className="min-w-0 flex-1 gap-0.5">
                      <Text variant="label" tone="inverse">
                        {item.role}
                      </Text>
                      <Text variant="caption" tone="inverse" className="leading-[20px] opacity-85">
                        {item.description}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <Text variant="tiny" tone="inverse" className="opacity-70">
              {APP_NAME} · Nền tảng hỗ trợ khám và theo dõi bệnh mày đay
            </Text>
          </ScrollView>
        </View>

        {/* Cột phải — Thẻ biểu mẫu đăng nhập */}
        <View className="flex-1 bg-bg">
          <ScrollView
            className="flex-1"
            contentContainerClassName="grow items-center justify-center px-8 py-10 xl:px-12"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View
              className={cn(
                'w-full gap-6 rounded-card border border-border bg-surface p-8',
                isWide ? 'max-w-[600px]' : 'max-w-[440px]',
                cardClassName,
              )}
              style={shadowStyle.raised}
            >
              <View className="gap-2">
                {backAction ? (
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="rounded-full bg-primary-soft px-3 py-1">
                      <Text variant="tiny" weight="semibold" tone="primary">
                        {badgeLabel}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={8}
                      onPress={backAction.onPress}
                      className="flex-row items-center gap-1.5 rounded-btn px-2 py-1 web:cursor-pointer hover:bg-surface-2/80 active:opacity-75"
                    >
                      <Icon as={ArrowLeft} size={15} color="muted" />
                      <Text variant="caption" weight="semibold" tone="muted">
                        {backAction.label}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View className="self-start rounded-full bg-primary-soft px-3 py-1">
                    <Text variant="tiny" weight="semibold" tone="primary">
                      {badgeLabel}
                    </Text>
                  </View>
                )}
                <Text variant="h1" accessibilityRole="header">
                  {title}
                </Text>
                {subtitle && (
                  <Text variant="caption" tone="muted" className="leading-[20px]">
                    {subtitle}
                  </Text>
                )}
              </View>

              {children}

              {footer && (
                <View className="gap-3 pt-1">
                  <Divider />
                  <View className="gap-2.5">{footer}</View>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}
