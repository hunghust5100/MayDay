import { Pill } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { ConsultationTreatmentStep } from '@/features/exams';
import { RecordSelector } from '@/features/medical-records';
import { Card, EmptyState, ErrorState, WebPageHeader } from '@/shared/ui';

export type DoctorPrescriptionsWebViewProps = {
  recordId: number | null;
  examId?: number | null;
  initialRecordId?: number | null;
  onSelectRecord: (id: number) => void;
  editable: boolean;
  detailError: boolean;
  onRetryDetail: () => void;
  onNavigateHome: () => void;
};

/**
 * Màn Đơn thuốc độc lập Desktop Web cho Bác sĩ:
 * Tái dùng chung ConsultationTreatmentStep (7.1 Điều trị theo bậc từ GET /medicines + 7.2 Ngừng thuốc).
 */
export function DoctorPrescriptionsWebView({
  recordId,
  examId,
  initialRecordId,
  onSelectRecord,
  editable,
  detailError,
  onRetryDetail,
  onNavigateHome,
}: DoctorPrescriptionsWebViewProps) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Đơn thuốc' },
            ]}
            title="Đơn thuốc & Hướng dẫn ngừng thuốc"
          />

          <Card padding="md">
            <RecordSelector
              presentation="dialog"
              value={recordId}
              onChange={onSelectRecord}
              initialRecordId={initialRecordId}
            />
          </Card>

          {detailError ? <ErrorState onRetry={onRetryDetail} /> : null}

          {recordId ? (
            <ConsultationTreatmentStep
              recordId={recordId}
              examId={examId}
              editable={editable}
            />
          ) : (
            <Card padding="lg">
              <EmptyState icon={Pill} title="Chọn hồ sơ bệnh án để xem hoặc kê đơn thuốc" />
            </Card>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
