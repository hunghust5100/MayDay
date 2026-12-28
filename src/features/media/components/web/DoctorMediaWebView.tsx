import { Images } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import { ConsultationTabMedia } from '@/features/exams';
import { RecordSelector } from '@/features/medical-records';
import { Card, EmptyState, WebPageHeader } from '@/shared/ui';

export type DoctorMediaWebViewProps = {
  recordId: number | null;
  lockedRecordId: number;
  recordStatus?: string;
  onSelectRecord: (id: number) => void;
  onNavigateHome: () => void;
};

/** Kho ảnh bệnh án Desktop Web cho Bác sĩ: RecordSelector dialog + lưới 4 cột tái dùng ConsultationTabMedia. */
export function DoctorMediaWebView({
  recordId,
  lockedRecordId,
  recordStatus,
  onSelectRecord,
  onNavigateHome,
}: DoctorMediaWebViewProps) {
  const activeRecordId = lockedRecordId || recordId;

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
              { label: 'Kho ảnh' },
            ]}
            title="Kho ảnh & Tài liệu"
          />

          {!lockedRecordId ? (
            <Card padding="md">
              <RecordSelector
                presentation="dialog"
                value={recordId}
                onChange={onSelectRecord}
                label="Bệnh án đính kèm"
                preferActive
              />
            </Card>
          ) : null}

          {activeRecordId ? (
            <ConsultationTabMedia
              recordId={activeRecordId}
              recordStatus={recordStatus}
              title={`Kho ảnh · Bệnh án #${activeRecordId}`}
            />
          ) : (
            <Card padding="lg">
              <EmptyState icon={Images} title="Chọn hồ sơ bệnh án để xem kho ảnh" />
            </Card>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
