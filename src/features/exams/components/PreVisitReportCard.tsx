import { FileText } from 'lucide-react-native';
import { View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { Badge, Card, ErrorState, Icon, InfoRow, Spinner, Text } from '@/shared/ui';
import { formatDate, formatDateTime } from '@/shared/utils';

import { usePreVisitReport } from '../hooks/useExams';
import type { MedicationAdherence, NonAdherenceReason, TreatmentResponse } from '../types';

export const ADHERENCE_LABELS: Record<MedicationAdherence, string> = {
  dung_deu: 'Dùng đều đặn đúng như đơn',
  dung_khong_deu: 'Có dùng nhưng không đều đặn',
  tu_dung_thuoc: 'Đã tự dừng thuốc giữa chừng',
  khong_duoc_ke_don: 'Lần trước không được kê thuốc',
};

export const NON_ADHERENCE_REASON_LABELS: Record<NonAdherenceReason, string> = {
  quen_uong: 'Quên uống',
  tu_dung_giam_lieu: 'Thấy đỡ nên tự giảm',
  tac_dung_phu: 'Tác dụng phụ',
  dung_khong_do: 'Dùng mà không đỡ',
  khong_mua_duoc: 'Không mua được',
  khac: 'Khác',
};

export const TREATMENT_RESPONSE_LABELS: Record<TreatmentResponse, string> = {
  het_trieu_chung: 'Hết hẳn triệu chứng',
  do_nhieu: 'Đỡ nhiều',
  do_mot_phan: 'Đỡ một phần',
  khong_do: 'Không đỡ',
  nang_hon: 'Nặng hơn trước',
};

export function PreVisitReportCard({ examId }: { examId: number }) {
  const reportQuery = usePreVisitReport(examId);

  if (reportQuery.isLoading) {
    return (
      <Card className="gap-2">
        <View className="flex-row items-center gap-2">
          <Icon as={FileText} size={18} color="primary" />
          <Text variant="h3">Báo cáo trước tái khám (B.9)</Text>
        </View>
        <Spinner />
      </Card>
    );
  }

  if (reportQuery.isError) {
    return (
      <Card className="gap-2">
        <View className="flex-row items-center gap-2">
          <Icon as={FileText} size={18} color="primary" />
          <Text variant="h3">Báo cáo trước tái khám (B.9)</Text>
        </View>
        <ErrorState
          description={getErrorMessage(reportQuery.error)}
          onRetry={() => void reportQuery.refetch()}
        />
      </Card>
    );
  }

  const report = reportQuery.data;
  if (!report) {
    return (
      <Card className="gap-1.5">
        <View className="flex-row items-center gap-2">
          <Icon as={FileText} size={18} color="muted" />
          <Text variant="h3">Báo cáo trước tái khám (B.9)</Text>
        </View>
        <Text variant="caption" tone="muted">
          Bệnh nhân chưa gửi báo cáo chuẩn bị trước tái khám cho phiên khám này.
        </Text>
      </Card>
    );
  }

  const reasons = (report.non_adherence_reasons ?? [])
    .map((r) =>
      r === 'khac' && report.non_adherence_other_reason
        ? `Khác (${report.non_adherence_other_reason})`
        : (NON_ADHERENCE_REASON_LABELS[r] ?? r),
    )
    .join(', ');

  return (
    <Card className="gap-2 border-primary/35">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <Icon as={FileText} size={18} color="primary" />
          <Text variant="h3">Báo cáo trước tái khám (B.9)</Text>
        </View>
        <Badge
          label={report.locked ? 'Đã khoá' : 'Đang mở'}
          tone={report.locked ? 'neutral' : 'success'}
          dot={false}
        />
      </View>
      <InfoRow
        label="Tuân thủ thuốc"
        value={ADHERENCE_LABELS[report.medication_adherence] ?? report.medication_adherence}
      />
      {reasons ? <InfoRow label="Lý do chưa đều" value={reasons} /> : null}
      <InfoRow
        label="Tác dụng phụ"
        value={
          report.has_side_effects
            ? report.side_effects_description || 'Có'
            : 'Không'
        }
      />
      <InfoRow
        label="Đáp ứng điều trị"
        value={TREATMENT_RESPONSE_LABELS[report.treatment_response] ?? report.treatment_response}
      />
      {report.question_for_doctor ? (
        <InfoRow label="Câu hỏi cho bác sĩ" value={report.question_for_doctor} />
      ) : null}
      {report.follow_up_date ? (
        <InfoRow label="Ngày hẹn tái khám" value={formatDate(report.follow_up_date)} />
      ) : null}
      {report.updated_at ? (
        <Text variant="caption" tone="muted">
          Cập nhật lần cuối: {formatDateTime(report.updated_at)}
        </Text>
      ) : null}
    </Card>
  );
}
