import { ArrowLeft, Stethoscope } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import {
  Button,
  Card,
  InfoGrid,
  Text,
  WebPageHeader,
  WebStatusPill,
} from '@/shared/ui';
import { cn, formatDate } from '@/shared/utils';

import type { ExamItem } from '../../types';
import { PreVisitReportCard } from '../PreVisitReportCard';
import { ConsultationCinduStep } from './ConsultationCinduStep';
import { ConsultationLesionStep } from './ConsultationLesionStep';
import { ConsultationVitalsStep } from './ConsultationVitalsStep';

type DetailTab = 'vitals' | 'lesions' | 'stimulation';

export type DoctorExamDetailWebViewProps = {
  exam: ExamItem;
  initialTab?: string;
  editable: boolean;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateExams: () => void;
  onOpenConsultation: () => void;
};

/**
 * Chi tiết lần khám độc lập Desktop Web (khi truy cập trực tiếp /doctor/exams/[examId]):
 * Tái dùng chung các panel Sinh hiệu / Sẩn phù / Test CIndU chuẩn Web và có nút mở Trạm khám đầy đủ.
 */
export function DoctorExamDetailWebView({
  exam,
  initialTab,
  editable,
  onBack,
  onNavigateHome,
  onNavigateExams,
  onOpenConsultation,
}: DoctorExamDetailWebViewProps) {
  const isAcute = exam.record_type === 'CAP';
  const [tab, setTab] = useState<DetailTab>(
    initialTab === 'stimulation' && !isAcute
      ? 'stimulation'
      : initialTab === 'lesions'
        ? 'lesions'
        : 'vitals',
  );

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
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Lần khám', onPress: onNavigateExams },
              { label: `Lần khám #${exam.visit_number ?? exam.exam_id}` },
            ]}
            title={`Lần khám #${exam.visit_number ?? exam.exam_id}`}
            badge={
              <View className="flex-row items-center gap-2">
                <WebStatusPill
                  label={exam.status === 'completed' ? 'Đã hoàn tất' : 'Đang khám'}
                  tone={exam.status === 'completed' ? 'success' : 'warning'}
                />
                {exam.record_type ? (
                  <WebStatusPill
                    label={isAcute ? 'Cấp tính' : 'Mạn tính'}
                    tone={isAcute ? 'warning' : 'info'}
                  />
                ) : null}
              </View>
            }
            actions={
              <>
                <Button
                  title="Quay lại"
                  size="sm"
                  variant="outline"
                  leftIcon={ArrowLeft}
                  onPress={onBack}
                />
                <Button
                  title="Mở hồ sơ khám đầy đủ"
                  size="sm"
                  leftIcon={Stethoscope}
                  onPress={onOpenConsultation}
                />
              </>
            }
          />

          <Card padding="lg">
            <InfoGrid
              columns={3}
              items={[
                { label: 'Bệnh án', value: `#${exam.record_id}` },
                { label: 'Ngày khám', value: exam.exam_date ? formatDate(exam.exam_date) : '—' },
                {
                  label: 'Hẹn tái khám',
                  value: exam.follow_up_date ? formatDate(exam.follow_up_date) : '—',
                },
                { label: 'Phòng khám', value: exam.clinic?.clinic_name || '—' },
                {
                  label: 'Bác sĩ',
                  value: exam.doctor?.doctor_name || exam.doctor?.full_name || '—',
                },
                { label: 'Tóm tắt', value: exam.visit_summary || '—' },
              ]}
            />
          </Card>

          <View className="flex-row items-center gap-2 border-b border-border">
            {(
              [
                { key: 'vitals', label: 'Dấu hiệu sinh tồn' },
                { key: 'lesions', label: 'Chi tiết sẩn phù' },
                ...(!isAcute ? [{ key: 'stimulation' as const, label: 'Test kích thích CIndU' }] : []),
              ] as const
            ).map((t) => {
              const active = tab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setTab(t.key)}
                  className={cn(
                    '-mb-[1px] border-b-2 px-4 py-2.5',
                    active ? 'border-primary' : 'border-transparent hover:border-border',
                  )}
                >
                  <Text
                    variant="caption"
                    weight={active ? 'bold' : 'semibold'}
                    tone={active ? 'primary' : 'muted'}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {tab === 'vitals' ? (
            <View className="gap-4">
              {!isAcute ? <PreVisitReportCard examId={exam.exam_id} /> : null}
              <ConsultationVitalsStep
                examId={exam.exam_id}
                recordId={exam.record_id}
                editable={editable}
              />
            </View>
          ) : tab === 'lesions' ? (
            <ConsultationLesionStep
              examId={exam.exam_id}
              recordId={exam.record_id}
              isAcute={isAcute}
              editable={editable}
            />
          ) : (
            <ConsultationCinduStep
              recordId={exam.record_id}
              examId={exam.exam_id}
              editable={editable}
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}
