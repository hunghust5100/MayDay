import { ArrowRight, Check, ChevronRight, Lock } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Badge, Card, Icon, Text, WebStatusPill } from '@/shared/ui';
import { cn } from '@/shared/utils';

import type { LesionKind } from '../../types';
import { formatSavedStatus, IntakeWebWizardShell } from './IntakeWebWizardShell';

type ChronicSectionItem = {
  readonly id: string;
  readonly title: string;
};

const MANIFESTATION_LABEL: Record<LesionKind, string> = {
  wheal: 'Chỉ nổi sẩn phù (hiện B.3 · ẩn B.4)',
  angioedema: 'Chỉ phù mạch (hiện B.4 · ẩn B.3)',
  both: 'Cả sẩn phù và phù mạch (hiện cả B.3 & B.4)',
};

function pairSections(items: readonly ChronicSectionItem[]): ChronicSectionItem[][] {
  const rows: ChronicSectionItem[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

export type ChronicMapWebViewProps = {
  sections: readonly ChronicSectionItem[];
  manifestation: LesionKind | null;
  completedSteps: readonly string[];
  visibleCount: number;
  nextId: string;
  progress: number;
  lastSavedAt: string | null;
  onOpenStep: (id: string) => void;
  onBack: () => void;
  onNavigateHome: () => void;
};

/**
 * Màn B.map (Bản đồ 10 mục Nhánh B) trên Desktop Web:
 * - Lưới 2 cột (10 mục B.1–B.10) hiển thị rõ trạng thái ẩn/hiện B.3 & B.4 theo B.2.
 */
export function ChronicMapWebView({
  sections,
  manifestation,
  completedSteps,
  visibleCount,
  nextId,
  progress,
  lastSavedAt,
  onOpenStep,
  onBack,
  onNavigateHome,
}: ChronicMapWebViewProps) {
  const doneSet = new Set(completedSteps);
  const visibleDoneCount = sections.filter((sec) => {
    const hiddenB3 = sec.id === 'B.3' && manifestation !== 'wheal' && manifestation !== 'both';
    const hiddenB4 = sec.id === 'B.4' && manifestation !== 'angioedema' && manifestation !== 'both';
    return !hiddenB3 && !hiddenB4 && doneSet.has(sec.id);
  }).length;
  const rows = pairSections(sections);

  return (
    <IntakeWebWizardShell
      breadcrumbs={[
        { label: 'Trang chủ', onPress: onNavigateHome },
        { label: 'Khai báo bệnh án' },
        { label: 'Bản đồ Nhánh B (10 mục)' },
      ]}
      title="Bản đồ 10 mục khai báo mày đay mạn"
      subtitle="Mục B.3 (sẩn phù) và B.4 (phù mạch) tự động ẩn hoặc hiện tương ứng với biểu hiện bạn chọn ở B.2."
      stepLabel="BỆNH ÁN MẠN TÍNH"
      refTag={`${visibleDoneCount}/${visibleCount} mục`}
      progress={visibleCount > 0 ? Math.min(visibleDoneCount / visibleCount, 1) : progress}
      contentMaxWidth={840}
      savedStatusText={formatSavedStatus(lastSavedAt)}
      onBack={onBack}
      primaryAction={{
        title: `Tiếp tục mục ${nextId}`,
        rightIcon: ArrowRight,
        onPress: () => onOpenStep(nextId),
      }}
    >
      <Card padding="md" className="flex-row flex-wrap items-center justify-between gap-3 border-primary/35 bg-primary-soft/45">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text weight="bold" tone="primary" className="text-[15px]">
            Biểu hiện hiện tại theo B.2
          </Text>
          <Text className="text-[14.5px] text-text">
            {manifestation
              ? MANIFESTATION_LABEL[manifestation]
              : 'Chưa chọn ở B.2 — hoàn tất B.2 để mở B.3 / B.4 phù hợp.'}
          </Text>
        </View>
        <WebStatusPill
          label={`Đã xong ${visibleDoneCount}/${visibleCount}`}
          tone={visibleDoneCount >= visibleCount ? 'success' : 'primary'}
          size="md"
        />
      </Card>

      <Card padding="lg" className="gap-3.5">
        {rows.map((row, rowIdx) => (
          <View key={`b-row-${rowIdx}`} className="flex-row items-stretch gap-3.5">
            {row.map((sec) => {
              const idx = sections.findIndex((s) => s.id === sec.id);
              const isB3Disabled =
                sec.id === 'B.3' && manifestation !== 'wheal' && manifestation !== 'both';
              const isB4Disabled =
                sec.id === 'B.4' && manifestation !== 'angioedema' && manifestation !== 'both';
              const isFollowUpOnly = sec.id === 'B.9' || sec.id === 'B.10';
              const disabled = isB3Disabled || isB4Disabled;
              const done = doneSet.has(sec.id);
              const active = nextId === sec.id;

              return (
                <Pressable
                  key={sec.id}
                  disabled={disabled}
                  accessibilityRole="button"
                  onPress={() => onOpenStep(sec.id)}
                  className={cn(
                    'min-h-[82px] min-w-0 flex-1 flex-row items-center gap-3 rounded-card border-[1.5px] px-4 py-3 active:opacity-85',
                    disabled
                      ? 'border-border bg-surface-2/60 opacity-60'
                      : active
                        ? 'border-primary bg-primary-soft/65'
                        : done
                          ? 'border-primary/45 bg-primary-soft/30 hover:bg-primary-soft/50'
                          : 'border-border bg-surface hover:border-primary/45 hover:bg-surface-2/40',
                  )}
                >
                  <View
                    className={cn(
                      'h-8 w-8 shrink-0 items-center justify-center rounded-full',
                      done
                        ? 'bg-primary'
                        : active
                          ? 'border-[1.5px] border-primary bg-surface'
                          : 'bg-surface-2',
                    )}
                  >
                    {done ? (
                      <Icon as={Check} size={15} color="on-primary" />
                    ) : disabled ? (
                      <Icon as={Lock} size={14} color="muted" />
                    ) : (
                      <Text
                        variant="caption"
                        weight="bold"
                        tone={active ? 'primary' : 'muted'}
                      >
                        {idx + 1}
                      </Text>
                    )}
                  </View>

                  <View className="min-w-0 flex-1 gap-1">
                    <Text
                      weight={active || done ? 'bold' : 'semibold'}
                      tone={active ? 'primary' : disabled ? 'muted' : 'default'}
                      className="text-[15px] leading-[21px]"
                    >
                      {sec.title}
                    </Text>
                    {disabled ? (
                      <Text className="text-[13px] text-muted">
                        Ẩn theo lựa chọn B.2
                      </Text>
                    ) : isFollowUpOnly ? (
                      <View className="self-start">
                        <Badge label="Trước tái khám" tone="info" dot={false} />
                      </View>
                    ) : done ? (
                      <Text className="text-[13px] font-sans-semibold text-primary">
                        Đã hoàn thành
                      </Text>
                    ) : active ? (
                      <Text className="text-[13px] font-sans-semibold text-primary">
                        Mục tiếp theo
                      </Text>
                    ) : null}
                  </View>

                  {!disabled ? (
                    <Icon
                      as={ChevronRight}
                      size={18}
                      color={active ? 'primary' : 'subtle'}
                    />
                  ) : null}
                </Pressable>
              );
            })}
            {row.length === 1 ? <View className="min-w-0 flex-1" /> : null}
          </View>
        ))}
      </Card>
    </IntakeWebWizardShell>
  );
}
