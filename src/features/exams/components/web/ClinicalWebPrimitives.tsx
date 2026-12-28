import { Check, ChevronDown, ChevronRight } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';

import { colors, shadowStyle } from '@/shared/theme';
import { Card, Icon, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

export type ClinicalTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary';

export type SeverityInterpretation = {
  label: string;
  tone: ClinicalTone;
};

/** Diễn giải chuẩn y khoa cho thang điểm UAS7 (0–42). */
export function interpretUas7(score: number | null | undefined): SeverityInterpretation | null {
  if (score == null || !Number.isFinite(score)) return null;
  if (score === 0) return { label: 'Không triệu chứng', tone: 'success' };
  if (score <= 6) return { label: 'Kiểm soát tốt', tone: 'success' };
  if (score <= 15) return { label: 'Nhẹ', tone: 'warning' };
  if (score <= 27) return { label: 'Trung bình', tone: 'warning' };
  return { label: 'Nặng', tone: 'danger' };
}

/** Diễn giải chuẩn y khoa cho UCT (0–16). */
export function interpretUct(score: number | null | undefined): SeverityInterpretation | null {
  if (score == null || !Number.isFinite(score)) return null;
  if (score >= 16) return { label: 'Kiểm soát hoàn toàn', tone: 'success' };
  if (score >= 12) return { label: 'Kiểm soát tốt', tone: 'success' };
  return { label: 'Chưa kiểm soát', tone: 'danger' };
}

/** Diễn giải chuẩn y khoa cho AECT (0–16). */
export function interpretAect(score: number | null | undefined): SeverityInterpretation | null {
  if (score == null || !Number.isFinite(score)) return null;
  return score >= 10
    ? { label: 'Kiểm soát tốt', tone: 'success' }
    : { label: 'Chưa kiểm soát', tone: 'danger' };
}

/** Diễn giải chuẩn y khoa cho DLQI (0–30). */
export function interpretDlqi(score: number | null | undefined): SeverityInterpretation | null {
  if (score == null || !Number.isFinite(score)) return null;
  if (score <= 1) return { label: 'Không ảnh hưởng', tone: 'success' };
  if (score <= 5) return { label: 'Ảnh hưởng nhẹ', tone: 'success' };
  if (score <= 10) return { label: 'Trung bình', tone: 'warning' };
  if (score <= 20) return { label: 'Rất lớn', tone: 'danger' };
  return { label: 'Cực kỳ lớn', tone: 'danger' };
}

/** Khoảng tham chiếu y khoa chuẩn để gắn cờ ↑ Cao / ↓ Thấp cho Mục 5.2 (chỉ phục vụ cảnh báo trực quan). */
export const LAB_REFERENCE_RANGES: Record<string, { lo: number; hi: number; unit: string }> = {
  wbc: { lo: 4, hi: 10, unit: 'G/L' },
  eosinophils: { lo: 0, hi: 0.5, unit: 'G/L' },
  basophils: { lo: 0, hi: 0.1, unit: 'G/L' },
  crp: { lo: 0, hi: 5, unit: 'mg/L' },
  esr_1h: { lo: 0, hi: 20, unit: 'mm' },
  esr_2h: { lo: 0, hi: 30, unit: 'mm' },
  ft3: { lo: 3.1, hi: 6.8, unit: 'pmol/L' },
  ft4: { lo: 12, hi: 22, unit: 'pmol/L' },
  tsh: { lo: 0.27, hi: 4.2, unit: 'mIU/L' },
  total_ige: { lo: 0, hi: 100, unit: 'IU/mL' },
  anti_tpo: { lo: 0, hi: 34, unit: 'IU/mL' },
};

const PILL_STYLES: Record<ClinicalTone, { bg: string; dot: string; text: string }> = {
  success: { bg: 'bg-success-soft', dot: 'bg-success-strong', text: 'text-success-strong' },
  warning: { bg: 'bg-warning-soft', dot: 'bg-warning-strong', text: 'text-warning-strong' },
  danger: { bg: 'bg-danger-soft', dot: 'bg-danger-strong', text: 'text-danger-strong' },
  info: { bg: 'bg-info-soft', dot: 'bg-info-strong', text: 'text-info-strong' },
  primary: { bg: 'bg-primary-soft', dot: 'bg-primary', text: 'text-primary-strong' },
  neutral: { bg: 'bg-surface-2', dot: 'bg-muted', text: 'text-muted' },
};

export function ClinicalSeverityPill({
  label,
  tone,
}: {
  label: string;
  tone: ClinicalTone;
}) {
  const st = PILL_STYLES[tone];
  return (
    <View className={cn('inline-flex flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-0.5', st.bg)}>
      <View className={cn('h-1.5 w-1.5 rounded-full', st.dot)} />
      <Text className={cn('font-sans-semibold text-[11.5px] leading-4', st.text)} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export type ChipOption = { value: string; label: string };

/** Radio chip bấm 1 chạm (bấm lại mục đang chọn để bỏ chọn) dùng 100% token MayDay. */
export function ClinicalRadioChips({
  label,
  value,
  options,
  onChange,
  disabled,
  compact,
  vertical,
  allowDeselect = true,
}: {
  label?: string;
  value: string;
  options: readonly ChipOption[];
  onChange: (next: string) => void;
  disabled?: boolean;
  compact?: boolean;
  vertical?: boolean;
  allowDeselect?: boolean;
}) {
  return (
    <View className="gap-1.5">
      {label ? (
        <Text variant="caption" weight="semibold" tone="muted">
          {label}
        </Text>
      ) : null}
      <View className={cn('flex-wrap gap-2', vertical ? 'flex-col items-start' : 'flex-row')}>
        {options.map((opt) => {
          const checked = value === opt.value;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              onPress={() => onChange(checked && allowDeselect ? '' : opt.value)}
              className={cn(
                'flex-row items-center gap-2 rounded-input border',
                compact ? 'px-2.5 py-1.5' : 'px-3 py-2',
                checked
                  ? 'border-primary bg-primary-soft'
                  : 'border-border bg-surface hover:border-primary/40 hover:bg-bg',
                disabled && 'opacity-50',
              )}
            >
              <View
                className={cn(
                  'items-center justify-center rounded-full border-[1.5px]',
                  compact ? 'h-3.5 w-3.5' : 'h-4 w-4',
                  checked ? 'border-primary bg-primary' : 'border-subtle bg-surface',
                )}
              >
                {checked ? <View className="h-1.5 w-1.5 rounded-full bg-surface" /> : null}
              </View>
              <Text
                className={cn(
                  compact ? 'text-xs' : 'text-[13.5px]',
                  checked ? 'font-sans-semibold text-primary-strong' : 'font-sans text-text',
                )}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Checkbox chip đơn lẻ bấm 1 chạm cho các cờ boolean nhiều lựa chọn (vd vị trí phù mạch, CIndU). */
export function ClinicalCheckChip({
  label,
  checked,
  onChange,
  disabled,
  compact,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      className={cn(
        'flex-row items-center gap-2 rounded-input border',
        compact ? 'px-2.5 py-1.5' : 'px-3 py-2',
        checked
          ? 'border-primary bg-primary-soft'
          : 'border-border bg-surface hover:border-primary/40 hover:bg-bg',
        disabled && 'opacity-50',
      )}
    >
      <View
        className={cn(
          'items-center justify-center rounded-[4px] border-[1.5px]',
          compact ? 'h-3.5 w-3.5' : 'h-4 w-4',
          checked ? 'border-primary bg-primary' : 'border-subtle bg-surface',
        )}
      >
        {checked ? <Icon as={Check} size={compact ? 10 : 11} color="on-primary" strokeWidth={3} /> : null}
      </View>
      <Text
        className={cn(
          compact ? 'text-xs' : 'text-[13.5px]',
          checked ? 'font-sans-semibold text-primary-strong' : 'font-sans text-text',
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Ô nhập số kèm đơn vị ghép đuôi + khoảng tham chiếu + cờ tự động ↑ Cao / ↓ Thấp + báo lỗi ngoài khoảng. */
export function UnitNumberInput({
  label,
  value,
  onChange,
  unit,
  placeholder,
  disabled,
  min,
  max,
  decimal = false,
  refRange,
}: {
  label?: string;
  value: string;
  onChange: (next: string) => void;
  unit?: string;
  placeholder?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
  decimal?: boolean;
  refRange?: { lo: number; hi: number };
}) {
  const normalized = value.trim().replace(',', '.');
  const parsed = normalized !== '' ? Number(normalized) : NaN;
  const isInvalidNum = normalized !== '' && !Number.isFinite(parsed);
  const outOfRange =
    Number.isFinite(parsed) &&
    ((min != null && parsed < min) ||
      (max != null && parsed > max) ||
      (!decimal && !Number.isInteger(parsed)));
  const flag =
    !outOfRange && refRange && Number.isFinite(parsed)
      ? parsed > refRange.hi
        ? 'hi'
        : parsed < refRange.lo
          ? 'lo'
          : null
      : null;

  return (
    <View className="min-w-0 gap-1">
      {label ? (
        <View className="flex-row flex-wrap items-center justify-between gap-1">
          <Text variant="caption" weight="semibold" tone="muted" numberOfLines={1}>
            {label}
          </Text>
          {flag === 'hi' ? (
            <View className="rounded-full bg-danger-soft px-1.5 py-0.5">
              <Text className="font-sans-bold text-[10.5px] leading-3 text-danger-strong">
                ↑ Cao
              </Text>
            </View>
          ) : flag === 'lo' ? (
            <View className="rounded-full bg-info-soft px-1.5 py-0.5">
              <Text className="font-sans-bold text-[10.5px] leading-3 text-info-strong">
                ↓ Thấp
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View
        className={cn(
          'flex-row items-stretch overflow-hidden rounded-input border bg-surface',
          isInvalidNum || outOfRange ? 'border-danger' : 'border-border',
          disabled && 'bg-surface-2 opacity-65',
        )}
      >
        <TextInput
          value={value}
          onChangeText={onChange}
          editable={!disabled}
          placeholder={placeholder ?? '—'}
          placeholderTextColor={colors.subtle}
          keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
          className="min-h-[38px] min-w-0 flex-1 px-3 py-2 font-sans text-sm text-text"
        />
        {unit ? (
          <View className="justify-center border-l border-border bg-surface-2/80 px-2.5">
            <Text variant="tiny" tone="muted" weight="medium">
              {unit}
            </Text>
          </View>
        ) : null}
      </View>

      {isInvalidNum || outOfRange ? (
        <Text variant="tiny" tone="danger">
          {min != null && max != null
            ? `Hợp lệ: ${min}–${max}${decimal ? '' : ' (số nguyên)'}`
            : 'Giá trị chưa hợp lệ'}
        </Text>
      ) : refRange ? (
        <Text variant="tiny" tone="subtle">
          Tham chiếu: {refRange.lo}–{refRange.hi} {unit ?? ''}
        </Text>
      ) : null}
    </View>
  );
}

/** Khối điều kiện thụt vào với viền trái màu primary nhạt (chỉ hiện khi điều kiện đúng). */
export function ConditionalSubBox({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <View
      className={cn(
        'mt-2 gap-3 rounded-r-card border-l-[3px] border-primary/45 bg-bg/75 p-4',
        className,
      )}
    >
      {children}
    </View>
  );
}

/** Card từng mục có số thứ tự, tỷ lệ hoàn thành k/n và khả năng thu gọn/mở rộng. */
export function CollapsibleSectionCard({
  no,
  title,
  filled,
  total,
  right,
  defaultCollapsed = false,
  children,
}: {
  no?: string;
  title: string;
  filled?: number;
  total?: number;
  right?: ReactNode;
  defaultCollapsed?: boolean;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const ratioTone =
    total && filled != null
      ? filled >= total
        ? 'bg-success-soft text-success-strong'
        : filled > 0
          ? 'bg-warning-soft text-warning-strong'
          : 'bg-surface-2 text-muted'
      : '';

  return (
    <Card padding="lg" className="gap-4" style={shadowStyle.card}>
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: !collapsed }}
          onPress={() => setCollapsed((c) => !c)}
          className="flex-row items-center gap-2"
        >
          <Icon as={collapsed ? ChevronRight : ChevronDown} size={16} color="muted" />
          {no ? (
            <View className="min-w-[26px] items-center justify-center rounded-lg bg-primary-soft px-2 py-0.5">
              <Text className="font-sans-bold text-xs text-primary-strong">{no}</Text>
            </View>
          ) : null}
          <Text variant="h3">{title}</Text>
        </Pressable>

        <View className="flex-row items-center gap-2">
          {total != null && total > 0 && filled != null ? (
            <View className={cn('rounded-full px-2.5 py-0.5', ratioTone.split(' ')[0])}>
              <Text className={cn('font-sans-semibold text-[11.5px]', ratioTone.split(' ')[1])}>
                {filled}/{total}
              </Text>
            </View>
          ) : null}
          {right}
        </View>
      </View>

      {!collapsed ? <View className="gap-4">{children}</View> : null}
    </Card>
  );
}

/** 3 thẻ chọn trực quan biểu hiện quá trình bệnh (Mục 2.1 — khớp enum BE `disease_course_manifestation`). */
export function ManifestationCards({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const items = [
    { value: 'Chi san phu', label: 'Chỉ sẩn phù', kind: 'wheal' as const },
    { value: 'Chi phu mach', label: 'Chỉ phù mạch', kind: 'angio' as const },
    { value: 'San phu + phu mach', label: 'Sẩn phù + phù mạch', kind: 'both' as const },
  ];

  return (
    <View className="flex-row flex-wrap gap-3">
      {items.map((item) => {
        const checked = value === item.value;
        return (
          <Pressable
            key={item.value}
            accessibilityRole="radio"
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            onPress={() => onChange(checked ? '' : item.value)}
            className={cn(
              'min-w-[175px] flex-1 items-center gap-2.5 rounded-card border-[1.5px] p-3.5',
              checked
                ? 'border-primary bg-primary-soft/65'
                : 'border-border bg-surface hover:border-primary/40 hover:bg-bg',
              disabled && 'opacity-55',
            )}
          >
            <View className="h-[58px] w-[142px] overflow-hidden rounded-[9px]">
              <Svg width={142} height={58} viewBox="0 0 150 64">
                <Rect x={1} y={1} width={148} height={62} rx={9} fill="#F6DCCD" />
                {item.kind === 'wheal' ? (
                  <G fill="#EAA6A3" stroke="#D4797A" strokeWidth={1.2}>
                    <Path d="M20 30c4-10 16-11 20-3s-4 16-12 15-10-5-8-12z" />
                    <Path d="M60 18c8-6 20-2 20 7s-10 10-16 9-9-11-4-16z" />
                    <Path d="M96 34c6-8 22-8 26 1s-6 17-16 16-14-9-10-17z" />
                    <Path d="M62 44c4-4 10-3 11 1s-3 8-7 8-7-5-4-9z" />
                  </G>
                ) : item.kind === 'angio' ? (
                  <G>
                    <Ellipse cx={75} cy={25} rx={40} ry={11} fill="#F0C3B3" />
                    <Path
                      d="M36 38c10-8 25-10 39-10s29 2 39 10c-8 13-25 18-39 18s-31-5-39-18z"
                      fill="#E39A95"
                      stroke="#C96F6D"
                      strokeWidth={1.4}
                    />
                    <Path
                      d="M44 39c10 4 21 5 31 5s21-1 31-5"
                      fill="none"
                      stroke="#B55A5A"
                      strokeWidth={1.4}
                    />
                  </G>
                ) : (
                  <G>
                    <G fill="#EAA6A3" stroke="#D4797A" strokeWidth={1.2}>
                      <Path d="M14 24c4-8 14-9 17-2s-4 13-10 12-9-4-7-10z" />
                      <Path d="M26 46c3-5 10-5 12 0s-3 8-7 8-7-4-5-8z" />
                    </G>
                    <Path
                      d="M58 36c9-7 23-9 36-9s26 2 36 9c-7 12-23 16-36 16s-29-4-36-16z"
                      fill="#E39A95"
                      stroke="#C96F6D"
                      strokeWidth={1.4}
                    />
                    <Path
                      d="M65 37c9 3 19 4 29 4s20-1 29-4"
                      fill="none"
                      stroke="#B55A5A"
                      strokeWidth={1.3}
                    />
                  </G>
                )}
              </Svg>
            </View>
            <View className="flex-row items-center gap-2">
              <View
                className={cn(
                  'h-4 w-4 items-center justify-center rounded-full border-[1.5px]',
                  checked ? 'border-primary bg-primary' : 'border-subtle bg-surface',
                )}
              >
                {checked ? <View className="h-1.5 w-1.5 rounded-full bg-surface" /> : null}
              </View>
              <Text
                variant="caption"
                weight="bold"
                tone={checked ? 'primary' : 'default'}
              >
                {item.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
