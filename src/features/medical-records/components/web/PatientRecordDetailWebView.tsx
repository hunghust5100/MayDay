import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Building2,
  CalendarClock,
  Camera,
  ChevronRight,
  ClipboardList,
  ClipboardPlus,
  FileText,
  FlaskConical,
  Pill,
  Search,
  Stethoscope,
  X,
} from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { ClinicalForm, type ClinicalTemplate, type FormValues } from '@/features/dynamic-form';
import { useExamDetail, useExamsList } from '@/features/exams';
import { QuestionImageField, useMedia } from '@/features/media';
import { usePrescriptions, useStopInstructions } from '@/features/prescriptions';
import { TextField } from '@/shared/form';
import type { ImageSelections } from '@/shared/types/clinical-form';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  ImageThumbnailGrid,
  ImageViewer,
  InfoGrid,
  Spinner,
  Text,
  Timeline,
  WebDetailLayout,
  WebPageHeader,
  WebRecordStatusPill,
  WebStatusPill,
  WEB_PAGE_PADDING,
  type ImageItem,
} from '@/shared/ui';
import { cn, formatDate, formatDateTime, parseApiDate, startOfDay, toApiDate } from '@/shared/utils';

import type { MedicalRecord, RecordSummary } from '../../types';
import { getPatientRecordTitle } from '../../utils/patient-labels';

type DetailTab = 'overview' | 'advice' | 'photos';

export type PatientRecordDetailWebViewProps = {
  record: MedicalRecord;
  summary?: RecordSummary;
  template?: ClinicalTemplate;
  contextLabels: Record<string, string>;
  actor: 'patient' | 'doctor';
  editable: boolean;
  online: boolean;
  userId?: number;
  values: FormValues;
  onChangeValues: (values: FormValues) => void;
  errors: Record<string, string>;
  linkedImagesLoading: boolean;
  images: ImageSelections;
  onChangeImage: (questionId: string, next: ImageSelections[string]) => void;
  saveAnswersPending: boolean;
  onSaveAnswers: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateRecords: () => void;
  onNavigateFollowUp: () => void;
  onNavigatePreVisit: () => void;
  onNavigatePrescriptions: () => void;
  onNavigateLabs: () => void;
  onNavigateLesions: () => void;
  confirmDialog: ReactNode;
};

function daysUntil(dateStr: string | null | undefined): number | null {
  const target = parseApiDate(dateStr);
  if (!target) return null;
  return Math.round((startOfDay(target).getTime() - startOfDay(new Date()).getTime()) / 86400000);
}

function PatientContextCard({
  title,
  data,
  contextLabels,
}: {
  title: string;
  data?: Record<string, unknown> | null;
  contextLabels: Record<string, string>;
}) {
  const entries = useMemo(() => {
    if (!data) return [];
    return Object.entries(data).filter(
      ([k, v]) =>
        k !== 'record_id' &&
        !k.endsWith('_id') &&
        v !== null &&
        v !== undefined &&
        v !== '',
    );
  }, [data]);

  if (entries.length === 0) return null;

  return (
    <Card padding="lg" className="gap-3">
      <Text variant="h3">{title}</Text>
      <Divider />
      <View className="gap-2.5">
        {entries.map(([key, val], idx) => (
          <View key={key}>
            {idx > 0 && <Divider className="mb-2.5" />}
            <View className="flex-row items-start justify-between gap-4">
              <Text className="max-w-[48%] text-[15px] leading-[22px] text-muted">
                {contextLabels[key] ?? key}
              </Text>
              <Text
                weight="semibold"
                className="flex-1 text-right text-[15px] leading-[22px] text-text"
              >
                {typeof val === 'boolean' ? (val ? 'Có' : 'Không') : String(val)}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

function QuickAsideLink({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: typeof Activity;
  title: string;
  subtitle?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-input px-3 py-3 hover:bg-primary-soft/30 active:opacity-80"
    >
      <View className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-soft">
        <Icon as={icon} size={18} color="primary-strong" />
      </View>
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="semibold" className="text-[15px] leading-[21px] text-text">
          {title}
        </Text>
        {subtitle ? (
          <Text className="text-[14px] leading-[19px] text-muted" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Icon as={ChevronRight} size={18} color="subtle" />
    </Pressable>
  );
}

/**
 * Chi tiết Bệnh án Desktop Web cho Bệnh nhân:
 * - Header gọn + 3 Tab ngang (Tổng quan & Câu trả lời · Dặn dò & Tái khám · Ảnh đính kèm)
 * - Bố cục 2 cột, cỡ chữ thân bài >= 15px dễ đọc cho người lớn tuổi.
 */
export function PatientRecordDetailWebView({
  record,
  summary,
  template,
  contextLabels,
  actor,
  editable,
  online,
  userId,
  values,
  onChangeValues,
  errors,
  linkedImagesLoading,
  images,
  onChangeImage,
  saveAnswersPending,
  onSaveAnswers,
  onBack,
  onNavigateHome,
  onNavigateRecords,
  onNavigateFollowUp,
  onNavigatePreVisit,
  onNavigatePrescriptions,
  onNavigateLabs,
  onNavigateLesions,
  confirmDialog,
}: PatientRecordDetailWebViewProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [templateSearch, setTemplateSearch] = useState('');

  const examsQuery = useExamsList(record.medical_record_id);
  const rxQuery = usePrescriptions(record.medical_record_id);
  const mediaQuery = useMedia(userId, record.medical_record_id);

  const exams = useMemo(
    () =>
      [...(examsQuery.data ?? [])].sort((a, b) =>
        String(b.exam_date ?? '').localeCompare(String(a.exam_date ?? '')) || (b.visit_number ?? 0) - (a.visit_number ?? 0),
      ),
    [examsQuery.data],
  );
  const latestDetail = useExamDetail(exams[0]?.exam_id ?? 0);
  const latestExam = latestDetail.data ?? exams[0] ?? null;
  const nextFollowUpExam =
    exams.find((e) => e.follow_up_date && (daysUntil(e.follow_up_date) ?? -1) >= 0) ??
    latestExam;
  const followUpDate = nextFollowUpExam?.follow_up_date ?? null;
  const remainingDays = daysUntil(followUpDate);
  const doctorInstructions =
    latestExam?.instructions?.trim() || record.instructions?.trim() || null;

  const latestRx = rxQuery.data?.[0] ?? null;
  const stopQuery = useStopInstructions(latestRx?.id ?? null);
  const stopItems = stopQuery.data?.instructions ?? [];
  const stopTextFallback = latestRx?.medications_to_stop_before_follow_up?.trim() || null;
  const todayKey = toApiDate(new Date());

  const galleryImages = useMemo(() => {
    const items: (ImageItem & { caption?: string })[] = [];
    const seen = new Set<string>();

    for (const att of mediaQuery.data ?? []) {
      if (!att.file_url || seen.has(att.file_url)) continue;
      seen.add(att.file_url);
      items.push({
        key: `media-${att.id}`,
        uri: att.file_url,
        caption: [att.file_name, att.created_at ? formatDateTime(att.created_at) : null]
          .filter(Boolean)
          .join(' · '),
      });
    }

    for (const list of Object.values(images)) {
      for (const img of list ?? []) {
        if (!img.file_url || seen.has(img.file_url)) continue;
        seen.add(img.file_url);
        items.push({
          key: `ans-${img.attachment_id ?? img.file_url}`,
          uri: img.file_url,
          caption: img.file_name ?? undefined,
        });
      }
    }
    return items;
  }, [images, mediaQuery.data]);

  const recordTypeLabel =
    record.record_type === 'CAP'
      ? 'Mày đay cấp'
      : record.record_type === 'MAN'
        ? 'Mày đay mạn'
        : undefined;

  const tabs: { key: DetailTab; label: string; badge?: number }[] = [
    { key: 'overview', label: 'Tổng quan & Câu trả lời' },
    {
      key: 'advice',
      label: 'Dặn dò & Tái khám',
      badge: exams.length > 0 ? exams.length : undefined,
    },
    {
      key: 'photos',
      label: 'Ảnh đính kèm',
      badge: galleryImages.length > 0 ? galleryImages.length : undefined,
    },
  ];

  const recordTitle = getPatientRecordTitle(record);
  const displayPatientName =
    record.patient_name ||
    (summary?.patient_name && !summary.patient_name.startsWith('Bệnh nhân #')
      ? summary.patient_name
      : '');
  const recordSubtitle = [
    displayPatientName || null,
    record.created_at ? `Ngày tạo ${formatDateTime(record.created_at)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName={WEB_PAGE_PADDING}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full gap-3.5">
          <WebPageHeader
            className="mb-1"
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Hồ sơ bệnh án', onPress: onNavigateRecords },
              { label: recordTitle },
            ]}
            title={recordTitle}
            subtitle={recordSubtitle || undefined}
            badge={
              <View className="flex-row items-center gap-2">
                <WebRecordStatusPill status={record.status} size="md" />
                {recordTypeLabel ? (
                  <WebStatusPill
                    label={recordTypeLabel}
                    tone={record.record_type === 'CAP' ? 'warning' : 'info'}
                    size="md"
                  />
                ) : null}
              </View>
            }
            actions={
              <Button
                title="Quay lại"
                variant="outline"
                size="sm"
                leftIcon={ArrowLeft}
                onPress={onBack}
              />
            }
          />

          {/* Thanh tab ngang */}
          <View className="flex-row flex-wrap items-center gap-2 border-b border-border pb-3">
            {tabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setActiveTab(tab.key)}
                  className={cn(
                    'min-h-[44px] flex-row items-center gap-2 rounded-full border px-4 py-2',
                    active
                      ? 'border-primary bg-primary'
                      : 'border-border bg-surface hover:border-primary/40 hover:bg-primary-soft/20',
                  )}
                >
                  <Text
                    weight="semibold"
                    className={cn('text-[15px]', active ? 'text-on-primary' : 'text-text')}
                  >
                    {tab.label}
                  </Text>
                  {tab.badge !== undefined ? (
                    <View
                      className={cn(
                        'min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5',
                        active ? 'bg-white/20' : 'bg-surface-2',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-sans-bold text-[12px]',
                          active ? 'text-on-primary' : 'text-muted',
                        )}
                      >
                        {tab.badge}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <WebDetailLayout
            asideWidth={350}
            asidePosition="right"
            main={
              activeTab === 'overview' ? (
                <>
                  <Card padding="lg" className="gap-4">
                    <View className="flex-row items-center gap-2">
                      <Icon as={ClipboardList} size={20} color="primary" />
                      <Text variant="h3">Thông tin bệnh án</Text>
                    </View>
                    <Divider />
                    <InfoGrid
                      columns={2}
                      items={[
                        {
                          label: 'Phân loại bệnh án',
                          value: recordTypeLabel ?? 'Chưa phân loại',
                        },
                        {
                          label: 'Ngày tạo / khám',
                          value: record.created_at ? formatDateTime(record.created_at) : '—',
                        },
                        {
                          label: 'Chẩn đoán ban đầu',
                          value: record.initial_clinic_diagnosis ?? '—',
                        },
                        {
                          label: 'Chẩn đoán tuyến trước',
                          value: record.referral_diagnosis ?? '—',
                        },
                        {
                          label: 'Thời gian khởi phát',
                          value:
                            record.onset_duration_weeks != null
                              ? `${record.onset_duration_weeks} tuần`
                              : '—',
                        },
                        {
                          label: 'Tiền sử gia đình',
                          value: record.family_history ?? '—',
                        },
                        {
                          label: 'Điều trị ngoại trú',
                          value: record.outpatient_treatment_start_date
                            ? `${formatDate(record.outpatient_treatment_start_date)}${
                                record.outpatient_treatment_end_date
                                  ? ` → ${formatDate(record.outpatient_treatment_end_date)}`
                                  : ''
                              }`
                            : '—',
                        },
                        {
                          label: 'Kết luận / Dặn dò',
                          value: record.instructions ?? '—',
                        },
                      ]}
                    />
                  </Card>

                  {template ? (
                    <Card padding="lg" className="gap-4">
                      <View className="flex-row flex-wrap items-center justify-between gap-3">
                        <View className="flex-row items-center gap-2">
                          <Icon as={FileText} size={20} color="primary" />
                          <Text variant="h3">{template.name}</Text>
                        </View>
                        <View className="w-full max-w-[320px] flex-row items-center gap-2">
                          <View className="min-w-0 flex-1">
                            <TextField
                              leftIcon={Search}
                              placeholder="Tìm phần, câu hỏi hoặc câu trả lời..."
                              value={templateSearch}
                              onChange={setTemplateSearch}
                            />
                          </View>
                          {templateSearch.trim() ? (
                            <Button
                              title="Xóa"
                              variant="ghost"
                              size="sm"
                              leftIcon={X}
                              onPress={() => setTemplateSearch('')}
                            />
                          ) : null}
                        </View>
                      </View>
                      <Divider />
                      <ClinicalForm
                        readOnly={!editable}
                        template={template}
                        actor={actor}
                        values={values}
                        onChange={editable ? onChangeValues : () => {}}
                        errors={errors}
                        searchQuery={templateSearch}
                        renderAttachments={
                          linkedImagesLoading
                            ? undefined
                            : (question, canEdit) => (
                                <QuestionImageField
                                  question={question}
                                  answer={values[question.question_id]}
                                  images={images[question.question_id] ?? []}
                                  onChange={(next) => onChangeImage(question.question_id, next)}
                                  editable={editable && canEdit}
                                  context={{
                                    medical_record_id: record.medical_record_id,
                                    question_id: question.question_id,
                                  }}
                                />
                              )
                        }
                      />
                      {editable && online ? (
                        <Button
                          title="Lưu câu trả lời"
                          loading={saveAnswersPending}
                          onPress={onSaveAnswers}
                        />
                      ) : null}
                    </Card>
                  ) : (
                    <View className="gap-4">
                      <PatientContextCard
                        title="Chẩn đoán chuyên khoa"
                        data={record.diagnosis}
                        contextLabels={contextLabels}
                      />
                      <PatientContextCard
                        title="Tiền sử bản thân"
                        data={record.self_history}
                        contextLabels={contextLabels}
                      />
                      <PatientContextCard
                        title="Bối cảnh dị ứng"
                        data={record.allergy_context}
                        contextLabels={contextLabels}
                      />
                      <PatientContextCard
                        title="Tình trạng nhiễm trùng"
                        data={record.infection_status}
                        contextLabels={contextLabels}
                      />
                      <PatientContextCard
                        title="Các đợt bệnh trước"
                        data={record.previous_episodes}
                        contextLabels={contextLabels}
                      />
                    </View>
                  )}
                </>
              ) : activeTab === 'advice' ? (
                <>
                  {examsQuery.isLoading ? (
                    <Card padding="lg" className="items-center py-10">
                      <Spinner />
                    </Card>
                  ) : (
                    <>
                      <Card padding="lg" className="gap-3.5 border-primary/40 bg-primary-soft/45">
                        <View className="flex-row flex-wrap items-center justify-between gap-2">
                          <View className="flex-row items-center gap-2">
                            <Icon as={CalendarClock} size={20} color="primary" />
                            <Text variant="h3" tone="primary">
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
                          <View className="gap-1.5">
                            <Text variant="h2" tone="primary">
                              {formatDate(followUpDate)}
                            </Text>
                            {nextFollowUpExam?.doctor?.full_name ? (
                              <Text className="text-[15.5px] text-text">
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
                            {nextFollowUpExam?.next_visit_plan ? (
                              <View className="mt-1 rounded-input bg-surface p-3.5">
                                <Text className="text-[15px] leading-[22px] text-text">
                                  Kế hoạch buổi khám tới: {nextFollowUpExam.next_visit_plan}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        ) : (
                          <Text className="text-[15px] leading-[22px] text-muted">
                            Bác sĩ chưa đặt lịch tái khám cụ thể cho bệnh án này.
                          </Text>
                        )}

                        <View className="flex-row flex-wrap gap-3 pt-1">
                          <Button
                            title="Mở trang Dặn dò & Tái khám"
                            variant="soft"
                            size="sm"
                            onPress={onNavigateFollowUp}
                          />
                          <Button
                            title="Khai báo trước tái khám (B.9–B.10)"
                            size="sm"
                            leftIcon={ClipboardPlus}
                            onPress={onNavigatePreVisit}
                          />
                        </View>
                      </Card>

                      <Card padding="lg" className="gap-3">
                        <View className="flex-row items-center gap-2">
                          <Icon as={Stethoscope} size={20} color="primary" />
                          <Text variant="h3">Dặn dò của bác sĩ</Text>
                        </View>
                        <Divider />
                        {doctorInstructions ? (
                          <View className="rounded-input bg-surface-2 p-4">
                            <Text className="text-[15.5px] leading-[24px] text-text">
                              {doctorInstructions}
                            </Text>
                          </View>
                        ) : (
                          <Text className="text-[15px] text-muted">
                            Chưa có lời dặn dò từ bác sĩ cho bệnh án này.
                          </Text>
                        )}
                        {latestExam?.visit_summary ? (
                          <View className="gap-1 pt-1">
                            <Text weight="semibold" className="text-[15px] text-muted">
                              Tóm tắt lần khám gần nhất
                            </Text>
                            <Text className="text-[15px] leading-[23px] text-text">
                              {latestExam.visit_summary}
                            </Text>
                          </View>
                        ) : null}
                      </Card>

                      {stopItems.length > 0 || stopTextFallback ? (
                        <Card padding="lg" className="gap-3 border-warning bg-warning-soft">
                          <View className="flex-row items-center gap-2">
                            <Icon as={AlertTriangle} size={20} color="warning" />
                            <Text variant="h3" tone="warning">
                              Thuốc cần ngưng trước tái khám
                            </Text>
                          </View>
                          {stopItems.map((ins, idx) => {
                            const shouldStopNow = Boolean(
                              ins.stop_from_date && todayKey >= ins.stop_from_date,
                            );
                            return (
                              <View
                                key={ins.stop_instruction_id ?? `${ins.medication_to_stop}-${idx}`}
                                className="gap-1 rounded-input bg-surface p-3.5"
                              >
                                <View className="flex-row items-center justify-between gap-2">
                                  <Text weight="bold" className="text-[15.5px]">
                                    {ins.medication_to_stop}
                                  </Text>
                                  {shouldStopNow ? (
                                    <WebStatusPill label="Cần ngưng ngay" tone="warning" size="md" />
                                  ) : null}
                                </View>
                                <Text className="text-[15px] leading-[22px] text-muted">
                                  {[
                                    ins.duration_off_days != null
                                      ? `Ngưng ${ins.duration_off_days} ngày`
                                      : null,
                                    ins.stop_from_date
                                      ? `Từ ${formatDate(ins.stop_from_date)}`
                                      : null,
                                    ins.purpose,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </Text>
                              </View>
                            );
                          })}
                          {stopItems.length === 0 && stopTextFallback ? (
                            <Text className="text-[15.5px] leading-[24px] text-text">
                              {stopTextFallback}
                            </Text>
                          ) : null}
                        </Card>
                      ) : null}

                      {exams.length > 0 ? (
                        <Card padding="lg" className="gap-3">
                          <Text variant="h3">Lịch sử các lần khám</Text>
                          <Divider />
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
                        </Card>
                      ) : null}
                    </>
                  )}
                </>
              ) : (
                <Card padding="lg" className="gap-4">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2">
                      <Icon as={Camera} size={20} color="primary" />
                      <Text variant="h3">Ảnh đính kèm bệnh án</Text>
                    </View>
                    {record.record_type !== 'CAP' ? (
                      <Button
                        title="Theo dõi tổn thương da"
                        size="sm"
                        variant="soft"
                        onPress={onNavigateLesions}
                      />
                    ) : null}
                  </View>
                  <Divider />
                  {mediaQuery.isLoading || linkedImagesLoading ? (
                    <View className="items-center py-10">
                      <Spinner />
                    </View>
                  ) : galleryImages.length === 0 ? (
                    <EmptyState
                      icon={Camera}
                      title="Chưa có ảnh đính kèm"
                      description="Các ảnh tổn thương hoặc vỏ thuốc bạn tải lên trong bệnh án sẽ hiển thị tại đây."
                      actionLabel={record.record_type !== 'CAP' ? 'Mở mục tổn thương da' : undefined}
                      onAction={record.record_type !== 'CAP' ? onNavigateLesions : undefined}
                    />
                  ) : (
                    <ImageThumbnailGrid
                      images={galleryImages}
                      columns={4}
                      onPress={(index) => setViewerIndex(index)}
                    />
                  )}
                </Card>
              )
            }
            aside={
              <>
                <Card padding="lg" className="gap-3.5">
                  <Text variant="h3">Tóm tắt hồ sơ</Text>
                  <Divider />
                  <View className="gap-2.5">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text className="text-[15px] text-muted">Trạng thái</Text>
                      <WebRecordStatusPill status={record.status} size="md" />
                    </View>
                    {recordTypeLabel ? (
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="text-[15px] text-muted">Phân loại</Text>
                        <Text weight="semibold" className="text-[15px]">
                          {recordTypeLabel}
                        </Text>
                      </View>
                    ) : null}
                    {record.assigned_doctor_name ? (
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="text-[15px] text-muted">Bác sĩ</Text>
                        <Text weight="semibold" className="text-[15px]">
                          {record.assigned_doctor_name}
                        </Text>
                      </View>
                    ) : null}
                    {record.created_at ? (
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="text-[15px] text-muted">Ngày tạo</Text>
                        <Text weight="semibold" className="text-[15px]">
                          {formatDate(record.created_at)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </Card>

                <Card padding="sm" className="gap-1">
                  <View className="px-3 pb-1 pt-2">
                    <Text variant="h3">Liên quan đến bệnh án</Text>
                  </View>
                  <Divider className="mx-3 mb-1" />
                  <QuickAsideLink
                    icon={CalendarClock}
                    title="Dặn dò & Lịch tái khám"
                    subtitle={followUpDate ? `Hẹn ${formatDate(followUpDate)}` : undefined}
                    onPress={onNavigateFollowUp}
                  />
                  <QuickAsideLink
                    icon={Pill}
                    title="Đơn thuốc của bệnh án"
                    onPress={onNavigatePrescriptions}
                  />
                  <QuickAsideLink
                    icon={FlaskConical}
                    title="Kết quả xét nghiệm"
                    onPress={onNavigateLabs}
                  />
                  {record.record_type !== 'CAP' ? (
                    <QuickAsideLink
                      icon={Activity}
                      title="Tổn thương & vùng da"
                      onPress={onNavigateLesions}
                    />
                  ) : null}
                </Card>
              </>
            }
          />
        </View>
      </ScrollView>

      <ImageViewer
        visible={viewerIndex !== null}
        onClose={() => setViewerIndex(null)}
        images={galleryImages.map((img) => img.uri)}
        initialIndex={viewerIndex ?? 0}
        captions={galleryImages.map((img) => img.caption)}
      />

      {confirmDialog}
    </View>
  );
}

export function PatientRecordDetailWebFallback({
  title,
  isLoading = false,
  errorMessage,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateRecords,
}: {
  title: string;
  isLoading?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateRecords: () => void;
}) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName={WEB_PAGE_PADDING}>
        <View className="w-full">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Hồ sơ bệnh án', onPress: onNavigateRecords },
              { label: title },
            ]}
            title={title}
            actions={
              <Button
                title="Quay lại"
                variant="outline"
                size="sm"
                leftIcon={ArrowLeft}
                onPress={onBack}
              />
            }
          />
          <Card padding="lg" className="items-center py-12">
            {isLoading ? (
              <Spinner />
            ) : (
              <ErrorState description={errorMessage} onRetry={onRetry} />
            )}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}
