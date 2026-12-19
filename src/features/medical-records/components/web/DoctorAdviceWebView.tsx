import {
  AlertTriangle,
  BellRing,
  Building2,
  CalendarClock,
  CheckCircle2,
  ClipboardPlus,
  Eye,
  Pill,
  Stethoscope,
} from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import type { ExamItem } from '@/features/exams';
import type { StopInstruction } from '@/features/prescriptions';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  Spinner,
  Text,
  Timeline,
  WebDetailLayout,
  WebPageHeader,
  WebStatusPill,
} from '@/shared/ui';
import { formatDate } from '@/shared/utils';

import { RecordSelector } from '../RecordSelector';

export type DoctorAdviceWebViewProps = {
  recordId: number | null;
  onChangeRecordId: (id: number) => void;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  exams: readonly ExamItem[];
  nextFollowUpExam: ExamItem | null;
  followUpDate: string | null;
  remainingDays: number | null;
  doctorInstructions: string | null;
  visitSummary: string | null;
  nextVisitPlan: string | null;
  stopItems: readonly StopInstruction[];
  stopTextFallback: string | null;
  todayKey: string;
  reminderSaved: boolean;
  onScheduleReminder: () => void;
  onNavigateHome: () => void;
  onNavigateRecordDetail: (recordId: number) => void;
  onNavigatePreVisit: (recordId: number) => void;
  onNavigatePrescriptions: (recordId: number) => void;
};

/**
 * Màn hình Dặn dò & Tái khám Desktop Web (Bệnh nhân):
 * - Trái: Lịch hẹn tái khám, Dặn dò bác sĩ, Timeline các lần khám cũ
 * - Phải: Cảnh báo ngưng thuốc trước tái khám (stop-instructions) + CTA Khai báo B.9–B.10
 * - Cỡ chữ thân bài >= 15px dễ đọc cho bệnh nhân lớn tuổi.
 */
export function DoctorAdviceWebView({
  recordId,
  onChangeRecordId,
  isLoading,
  isError,
  onRetry,
  exams,
  nextFollowUpExam,
  followUpDate,
  remainingDays,
  doctorInstructions,
  visitSummary,
  nextVisitPlan,
  stopItems,
  stopTextFallback,
  todayKey,
  reminderSaved,
  onScheduleReminder,
  onNavigateHome,
  onNavigateRecordDetail,
  onNavigatePreVisit,
  onNavigatePrescriptions,
}: DoctorAdviceWebViewProps) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1280px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Dặn dò & Tái khám' },
            ]}
            title="Dặn dò & Tái khám"
            subtitle="Xem lịch hẹn tái khám, lời dặn chăm sóc của bác sĩ và danh sách thuốc cần ngưng trước khi khám lại."
            actions={
              recordId !== null ? (
                <>
                  <Button
                    title="Xem chi tiết bệnh án"
                    variant="outline"
                    size="sm"
                    leftIcon={Eye}
                    onPress={() => onNavigateRecordDetail(recordId)}
                  />
                  <Button
                    title="Khai báo trước tái khám (B.9–B.10)"
                    size="sm"
                    leftIcon={ClipboardPlus}
                    onPress={() => onNavigatePreVisit(recordId)}
                  />
                </>
              ) : undefined
            }
          />

          <Card padding="md" className="gap-3">
            <RecordSelector
              value={recordId}
              onChange={onChangeRecordId}
              preferActive
              presentation="dialog"
            />
          </Card>

          {recordId !== null && isLoading ? (
            <Card padding="lg" className="items-center py-12">
              <Spinner />
            </Card>
          ) : recordId !== null && isError ? (
            <Card padding="lg">
              <ErrorState onRetry={onRetry} />
            </Card>
          ) : recordId === null ? (
            <Card padding="lg">
              <EmptyState
                icon={CalendarClock}
                title="Chưa chọn bệnh án"
                description="Chọn một hồ sơ bệnh án ở trên để xem dặn dò của bác sĩ và lịch hẹn tái khám."
              />
            </Card>
          ) : (
            <WebDetailLayout
              asideWidth={390}
              asidePosition="right"
              main={
                <>
                  {/* Khối 1: Lịch hẹn tái khám */}
                  <Card padding="lg" className="gap-4 border-primary/40 bg-primary-soft/45">
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <View className="flex-row items-center gap-2.5">
                        <Icon as={CalendarClock} size={22} color="primary" />
                        <Text variant="h2" tone="primary">
                          Lịch hẹn tái khám
                        </Text>
                      </View>
                      {remainingDays !== null ? (
                        <WebStatusPill
                          label={
                            remainingDays === 0
                              ? 'Hôm nay'
                              : remainingDays > 0
                                ? `Còn ${remainingDays} ngày`
                                : 'Đã qua ngày hẹn'
                          }
                          tone={
                            remainingDays === 0
                              ? 'warning'
                              : remainingDays > 0
                                ? 'primary'
                                : 'neutral'
                          }
                          size="md"
                        />
                      ) : null}
                    </View>

                    {followUpDate ? (
                      <View className="gap-2">
                        <Text variant="h1" tone="primary">
                          {formatDate(followUpDate)}
                        </Text>
                        <View className="flex-row flex-wrap items-center gap-4">
                          {nextFollowUpExam?.doctor?.full_name ? (
                            <Text className="text-[15.5px] leading-[23px] text-text">
                              Bác sĩ phụ trách:{' '}
                              <Text weight="semibold" className="text-[15.5px]">
                                {nextFollowUpExam.doctor.full_name}
                              </Text>
                            </Text>
                          ) : null}
                          {nextFollowUpExam?.clinic?.clinic_name ? (
                            <View className="flex-row items-center gap-1.5">
                              <Icon as={Building2} size={16} color="muted" />
                              <Text className="text-[15px] text-muted">
                                {nextFollowUpExam.clinic.clinic_name}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        {nextVisitPlan ? (
                          <View className="mt-1 rounded-input bg-surface p-3.5">
                            <Text className="text-[15px] leading-[23px] text-text">
                              <Text weight="semibold" className="text-[15px]">
                                Kế hoạch buổi khám tới:{' '}
                              </Text>
                              {nextVisitPlan}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ) : (
                      <Text className="text-[15.5px] leading-[23px] text-muted">
                        Bác sĩ chưa đặt lịch tái khám cụ thể cho bệnh án này.
                      </Text>
                    )}

                    <View className="flex-row flex-wrap gap-3 pt-1">
                      <Button
                        title={reminderSaved ? 'Đã lưu ghi nhớ hẹn' : 'Nhắc trước ngày hẹn'}
                        variant={reminderSaved ? 'soft' : 'outline'}
                        leftIcon={BellRing}
                        onPress={onScheduleReminder}
                      />
                    </View>
                  </Card>

                  {/* Khối 2: Dặn dò của bác sĩ */}
                  <Card padding="lg" className="gap-3.5">
                    <View className="flex-row items-center gap-2.5">
                      <Icon as={Stethoscope} size={22} color="primary" />
                      <Text variant="h2">Dặn dò của bác sĩ</Text>
                    </View>
                    <Divider />
                    {doctorInstructions ? (
                      <View className="rounded-input bg-surface-2 p-4">
                        <Text className="text-[16px] leading-[25px] text-text">
                          {doctorInstructions}
                        </Text>
                      </View>
                    ) : (
                      <Text className="text-[15.5px] leading-[23px] text-muted">
                        Chưa có lời dặn dò từ bác sĩ cho bệnh án này.
                      </Text>
                    )}
                    {visitSummary ? (
                      <View className="gap-1.5 pt-1">
                        <Text weight="semibold" className="text-[15px] text-muted">
                          Tóm tắt lần khám gần nhất
                        </Text>
                        <Text className="text-[15.5px] leading-[24px] text-text">
                          {visitSummary}
                        </Text>
                      </View>
                    ) : null}
                  </Card>

                  {/* Khối 3: Timeline lịch sử các lần khám cũ */}
                  <Card padding="lg" className="gap-3.5">
                    <Text variant="h2">Lịch sử các lần khám</Text>
                    <Divider />
                    {exams.length > 0 ? (
                      <Timeline
                        items={exams.map((ex, i) => ({
                          key: String(ex.exam_id),
                          title: `Lần khám ${ex.visit_number ?? exams.length - i}`,
                          time: formatDate(ex.exam_date),
                          description: [
                            ex.doctor?.full_name ? `BS. ${ex.doctor.full_name}` : null,
                            ex.clinic?.clinic_name,
                            ex.instructions ? `Dặn dò: ${ex.instructions}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · '),
                          tone: i === 0 ? 'primary' : 'neutral',
                        }))}
                      />
                    ) : (
                      <Text className="text-[15px] text-muted">
                        Chưa có lịch sử lần khám nào cho bệnh án này.
                      </Text>
                    )}
                  </Card>
                </>
              }
              aside={
                <>
                  {/* Cảnh báo ngưng thuốc trước tái khám */}
                  {stopItems.length > 0 || stopTextFallback ? (
                    <Card padding="lg" className="gap-3.5 border-warning bg-warning-soft">
                      <View className="flex-row items-center gap-2">
                        <Icon as={AlertTriangle} size={22} color="warning" />
                        <Text variant="h3" tone="warning">
                          Thuốc cần ngưng trước tái khám
                        </Text>
                      </View>
                      <Text className="text-[15px] leading-[22px] text-text">
                        Vui lòng ngưng đúng thời gian dưới đây để kết quả xét nghiệm và test kích thích chính xác:
                      </Text>

                      {stopItems.map((ins, idx) => {
                        const shouldStopNow = Boolean(
                          ins.stop_from_date && todayKey >= ins.stop_from_date,
                        );
                        return (
                          <View
                            key={ins.stop_instruction_id ?? `${ins.medication_to_stop}-${idx}`}
                            className="gap-1.5 rounded-input bg-surface p-3.5"
                          >
                            <View className="flex-row items-center justify-between gap-2">
                              <View className="min-w-0 flex-1 flex-row items-center gap-2">
                                <Icon as={Pill} size={16} color="warning" />
                                <Text weight="bold" className="min-w-0 flex-1 text-[15.5px]">
                                  {ins.medication_to_stop}
                                </Text>
                              </View>
                              {shouldStopNow ? (
                                <WebStatusPill label="Cần ngưng ngay" tone="warning" size="md" />
                              ) : null}
                            </View>
                            <Text className="text-[15px] leading-[22px] text-muted">
                              {[
                                ins.duration_off_days != null
                                  ? `Ngưng ${ins.duration_off_days} ngày`
                                  : null,
                                ins.stop_from_date ? `Từ ${formatDate(ins.stop_from_date)}` : null,
                                ins.purpose,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </Text>
                          </View>
                        );
                      })}

                      {stopItems.length === 0 && stopTextFallback ? (
                        <View className="rounded-input bg-surface p-3.5">
                          <Text className="text-[15.5px] leading-[23px] text-text">
                            {stopTextFallback}
                          </Text>
                        </View>
                      ) : null}

                      <Button
                        title="Xem đơn thuốc đầy đủ"
                        size="sm"
                        variant="outline"
                        onPress={() => onNavigatePrescriptions(recordId)}
                      />
                    </Card>
                  ) : (
                    <Card padding="lg" className="gap-3 border-border bg-surface">
                      <View className="flex-row items-center gap-2">
                        <Icon as={CheckCircle2} size={20} color="success" />
                        <Text variant="h3">Ngưng thuốc trước tái khám</Text>
                      </View>
                      <Text className="text-[15px] leading-[22px] text-muted">
                        Hiện chưa có chỉ định ngưng thuốc đặc biệt nào trước buổi tái khám tiếp theo.
                      </Text>
                      <Button
                        title="Xem đơn thuốc"
                        size="sm"
                        variant="soft"
                        onPress={() => onNavigatePrescriptions(recordId)}
                      />
                    </Card>
                  )}

                  {/* CTA Khai báo trước tái khám (B.9–B.10) */}
                  <Card padding="lg" className="gap-3.5 border-primary/35 bg-surface">
                    <View className="flex-row items-center gap-2">
                      <Icon as={ClipboardPlus} size={20} color="primary" />
                      <Text variant="h3">Chuẩn bị trước tái khám</Text>
                    </View>
                    <Text className="text-[15px] leading-[23px] text-muted">
                      Cập nhật mức độ tuân thủ thuốc, tác dụng phụ (nếu có), câu hỏi muốn gửi bác sĩ và ảnh tổn thương theo dõi trước ngày hẹn.
                    </Text>
                    <Button
                      title="Mở Khai báo B.9–B.10"
                      leftIcon={ClipboardPlus}
                      fullWidth
                      onPress={() => onNavigatePreVisit(recordId)}
                    />
                  </Card>
                </>
              }
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}
