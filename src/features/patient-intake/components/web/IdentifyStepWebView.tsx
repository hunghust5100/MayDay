import { StatusBar } from 'expo-status-bar';
import {
  ArrowLeft,
  ClipboardCheck,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react-native';
import { useContext, useId } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { APP_NAME } from '@/shared/constants';
import { colors, shadowStyle } from '@/shared/theme';
import {
  Button,
  Icon,
  ScreenNoticeContext,
  Text,
} from '@/shared/ui';

import { AccountOptions } from '../AccountOptions';

export type IdentifyStepWebViewProps = {
  onContinue: () => void;
  canContinue: boolean;
  onBack: () => void;
};

const INTAKE_STEPS_OVERVIEW = [
  {
    icon: UserCheck,
    title: '1. Định danh bệnh nhân',
    description: 'Kiểm tra thông tin cá nhân và liên hệ.',
  },
  {
    icon: ClipboardCheck,
    title: '2. Phân loại tổn thương',
    description: 'Chọn loại tổn thương, thêm ảnh và thời gian xuất hiện.',
  },
  {
    icon: ShieldCheck,
    title: '3. Đánh giá nguy cơ',
    description: 'Khai báo tiền sử dị ứng và bệnh nền.',
  },
  {
    icon: Stethoscope,
    title: '4. Khai báo chi tiết',
    description: 'Hoàn thành các câu hỏi theo nhánh cấp hoặc mạn tính.',
  },
] as const;

function IdentifyBackdrop() {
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

/**
 * Màn 1.1 (Định danh ban đầu) trên Desktop Web — bố cục 2 cột gọn gàng đồng bộ với LoginWebLayout.
 */
export function IdentifyStepWebView({
  onContinue,
  canContinue,
  onBack,
}: IdentifyStepWebViewProps) {
  const notice = useContext(ScreenNoticeContext);

  return (
    <View className="flex-1 bg-bg">
      <StatusBar style="dark" />
      {notice}
      <View className="flex-1 flex-row">
        {/* Cột trái: Thương hiệu & tóm tắt luồng khai báo */}
        <View className="w-[40%] min-w-[360px] max-w-[540px] overflow-hidden bg-primary">
          <IdentifyBackdrop />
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
                  Khai báo bệnh án mày đay
                </Text>
              </View>
            </View>

            <View className="my-8 gap-6">
              <View className="gap-3">
                <Text variant="display" tone="inverse" className="leading-[42px]">
                  Chuẩn bị hồ sơ khám nhanh trước khi gặp bác sĩ
                </Text>
                <Text variant="body-lg" tone="inverse" className="leading-[25px] opacity-85">
                  Thông tin định danh, ảnh tổn thương và tiền sử dị ứng được lưu tự động để bạn tiếp tục mọi lúc.
                </Text>
              </View>

              <View className="gap-3">
                {INTAKE_STEPS_OVERVIEW.map((item) => (
                  <View
                    key={item.title}
                    className="flex-row items-start gap-3.5 rounded-card border border-white/15 bg-white/10 p-4"
                  >
                    <View className="mt-0.5 h-9 w-9 shrink-0 items-center justify-center rounded-input bg-white/15">
                      <Icon as={item.icon} size={18} color="on-primary" />
                    </View>
                    <View className="min-w-0 flex-1 gap-0.5">
                      <Text variant="label" tone="inverse">
                        {item.title}
                      </Text>
                      <Text variant="caption" tone="inverse" className="leading-[20px] opacity-85">
                        {item.description}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <View className="flex-row items-center gap-2 opacity-80">
              <Icon as={ShieldCheck} size={15} color="on-primary" />
              <Text variant="tiny" tone="inverse">
                {APP_NAME} · Dữ liệu y tế được bảo mật theo hồ sơ cá nhân
              </Text>
            </View>
          </ScrollView>
        </View>

        {/* Cột phải: Thẻ chọn định danh */}
        <View className="flex-1 bg-bg">
          <ScrollView
            className="flex-1"
            contentContainerClassName="grow items-center justify-center px-8 py-10 xl:px-12"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View
              className="w-full max-w-[600px] gap-6 rounded-card border border-border bg-surface p-8"
              style={shadowStyle.raised}
            >
              <View className="gap-3">
                <View className="flex-row items-center justify-between gap-2">
                  <View className="rounded-full bg-primary-soft px-3 py-1">
                    <Text variant="tiny" weight="semibold" tone="primary">
                      Bước 1/4 · Định danh
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={onBack}
                    className="flex-row items-center gap-1.5 rounded-btn px-2 py-1 hover:bg-surface-2/80 active:opacity-75"
                  >
                    <Icon as={ArrowLeft} size={15} color="muted" />
                    <Text variant="caption" weight="semibold" tone="muted">
                      Quay lại
                    </Text>
                  </Pressable>
                </View>

                <View className="gap-1.5 pt-1">
                  <Text variant="h1" accessibilityRole="header" className="text-[26px] leading-[34px]">
                    Bạn đã từng khám tại viện chưa?
                  </Text>
                </View>
              </View>

              <AccountOptions />
              <Button title="Tiếp tục" disabled={!canContinue} fullWidth onPress={onContinue} />
            </View>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}
