import { ArrowRight, Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Card, Icon, Text, WebStatusPill } from '@/shared/ui';
import { cn } from '@/shared/utils';

import { formatSavedStatus, IntakeWebWizardShell } from './IntakeWebWizardShell';

type AcuteSectionItem = {
  readonly id: string;
  readonly title: string;
};

function chunkIntoRows<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

export type AcuteMapWebViewProps = {
  sections: readonly AcuteSectionItem[];
  completedSteps: readonly string[];
  nextStep: AcuteSectionItem;
  progress: number;
  lastSavedAt: string | null;
  onOpenStep: (stepId: string) => void;
  onBack: () => void;
  onNavigateHome: () => void;
};

/**
 * Màn A.map (Bản đồ 9 phần Nhánh A) trên Desktop Web:
 * - Lưới 3×3 (A.1–A.9) hiển thị rõ trạng thái Đã xong / Tiếp theo / Chưa làm.
 */
export function AcuteMapWebView({
  sections,
  completedSteps,
  nextStep,
  progress,
  lastSavedAt,
  onOpenStep,
  onBack,
  onNavigateHome,
}: AcuteMapWebViewProps) {
  const doneSet = new Set(completedSteps);
  const rows = chunkIntoRows(sections, 3);

  return (
    <IntakeWebWizardShell
      breadcrumbs={[
        { label: 'Trang chủ', onPress: onNavigateHome },
        { label: 'Khai báo bệnh án' },
        { label: 'Bản đồ Nhánh A (9 phần)' },
      ]}
      title="Bản đồ 9 phần khai báo mày đay cấp"
      subtitle="Bạn có thể dừng giữa chừng, hệ thống tự động lưu lại tiến độ để tiếp tục bất cứ lúc nào."
      stepLabel="BỆNH ÁN MÀY ĐAY CẤP"
      refTag={`${doneSet.size}/${sections.length} phần`}
      progress={progress}
      contentMaxWidth={840}
      savedStatusText={formatSavedStatus(lastSavedAt)}
      onBack={onBack}
      primaryAction={{
        title: `Tiếp tục phần ${nextStep.id}`,
        rightIcon: ArrowRight,
        onPress: () => onOpenStep(nextStep.id),
      }}
    >
      <Card padding="lg" className="gap-4">
        <View className="flex-row items-center justify-between gap-3">
          <Text variant="h3">Chọn phần để khai báo hoặc xem lại</Text>
          <WebStatusPill
            label={`Đã hoàn thành ${doneSet.size}/${sections.length}`}
            tone={doneSet.size === sections.length ? 'success' : 'primary'}
            size="md"
          />
        </View>

        <View className="gap-3.5">
          {rows.map((row, rowIdx) => (
            <View key={`row-${rowIdx}`} className="flex-row items-stretch gap-3.5">
              {row.map((sec) => {
                const idx = sections.findIndex((s) => s.id === sec.id);
                const done = doneSet.has(sec.id);
                const active = nextStep.id === sec.id;
                const cleanTitle = sec.title.replace(`${sec.id} `, '');

                return (
                  <Pressable
                    key={sec.id}
                    accessibilityRole="button"
                    onPress={() => onOpenStep(sec.id)}
                    className={cn(
                      'min-h-[118px] min-w-0 flex-1 justify-between gap-3 rounded-card border-[1.5px] p-4 active:opacity-85',
                      active
                        ? 'border-primary bg-primary-soft/65'
                        : done
                          ? 'border-primary/45 bg-primary-soft/30 hover:bg-primary-soft/50'
                          : 'border-border bg-surface hover:border-primary/45 hover:bg-surface-2/40',
                    )}
                  >
                    <View className="flex-row items-center justify-between gap-2">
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

                      <WebStatusPill
                        label={done ? 'Đã xong' : active ? 'Tiếp theo' : 'Chưa làm'}
                        tone={done ? 'success' : active ? 'primary' : 'neutral'}
                      />
                    </View>

                    <View className="gap-0.5">
                      <Text
                        variant="tiny"
                        weight="bold"
                        tone={active || done ? 'primary' : 'muted'}
                      >
                        {sec.id}
                      </Text>
                      <Text
                        weight={active || done ? 'bold' : 'semibold'}
                        className="text-[15.5px] leading-[21px] text-text"
                      >
                        {cleanTitle}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
              {row.length < 3
                ? Array.from({ length: 3 - row.length }).map((_, emptyIdx) => (
                    <View key={`empty-${emptyIdx}`} className="min-w-0 flex-1" />
                  ))
                : null}
            </View>
          ))}
        </View>
      </Card>
    </IntakeWebWizardShell>
  );
}
