import { Home, Info, Save, UserRound } from 'lucide-react-native';
import { View } from 'react-native';

import { OCCUPATION_OPTIONS } from '@/features/profile';
import { NumberField, RadioGroup, SelectField, TextField } from '@/shared/form';
import { Button, Card, Divider, Icon, Spinner, Text } from '@/shared/ui';

import { formatSavedStatus, IntakeWebWizardShell } from './IntakeWebWizardShell';

const GENDER_CHOICES = [
  { value: 'Nam' as const, label: 'Nam' },
  { value: 'Nu' as const, label: 'Nữ' },
];

export type IdentityFormWebViewProps = {
  hisPatientCode: string;
  onChangeHisCode: (value: string) => void;
  fullName: string;
  onChangeFullName: (value: string) => void;
  yearOfBirth: number | null;
  onChangeYearOfBirth: (value: number | null) => void;
  gender: 'Nam' | 'Nu' | null;
  onChangeGender: (value: 'Nam' | 'Nu') => void;
  phoneNumber: string;
  onChangePhoneNumber: (value: string) => void;
  heightCm: number | null;
  onChangeHeightCm: (value: number | null) => void;
  weightKg: number | null;
  onChangeWeightKg: (value: number | null) => void;
  occupation: string;
  onChangeOccupation: (value: string) => void;
  isSaving: boolean;
  lastSavedAt: string | null;
  onSaveAndContinue: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
};

/** Trạng thái đang tải hồ sơ trên Desktop Web cho Màn 1.2. */
export function IdentityFormLoadingWebView({
  onNavigateHome,
}: {
  onNavigateHome: () => void;
}) {
  return (
    <IntakeWebWizardShell
      breadcrumbs={[
        { label: 'Trang chủ', onPress: onNavigateHome },
        { label: 'Khai báo bệnh án' },
        { label: 'Thông tin định danh' },
      ]}
      title="Thông tin định danh bệnh nhân"
      stepLabel="BƯỚC 1/4 · HÀNH CHÍNH"
      refTag="BA MẠN · A1"
      progress={0.25}
      contentMaxWidth={840}
      savedStatusText="Đang tải hồ sơ..."
      savedStatusTone="neutral"
    >
      <Card padding="lg" className="items-center py-14">
        <Spinner />
      </Card>
    </IntakeWebWizardShell>
  );
}

/**
 * Màn 1.2 (Thông tin hành chính — Slide 4 phải) trên Desktop Web:
 * - Form 2 cột rõ ràng cho 7 trường hành chính + mã HIS (prefill từ Sign-up & Profile).
 */
export function IdentityFormWebView({
  hisPatientCode,
  onChangeHisCode,
  fullName,
  onChangeFullName,
  yearOfBirth,
  onChangeYearOfBirth,
  gender,
  onChangeGender,
  phoneNumber,
  onChangePhoneNumber,
  heightCm,
  onChangeHeightCm,
  weightKg,
  onChangeWeightKg,
  occupation,
  onChangeOccupation,
  isSaving,
  lastSavedAt,
  onSaveAndContinue,
  onBack,
  onNavigateHome,
}: IdentityFormWebViewProps) {
  return (
    <IntakeWebWizardShell
      breadcrumbs={[
        { label: 'Trang chủ', onPress: onNavigateHome },
        { label: 'Khai báo bệnh án' },
        { label: 'Thông tin định danh' },
      ]}
      title="Thông tin định danh bệnh nhân"
      subtitle="Kiểm tra và bổ sung nhanh các thông tin cơ bản trước khi khai báo triệu chứng."
      stepLabel="BƯỚC 1/4 · THÔNG TIN HÀNH CHÍNH"
      refTag="BA MẠN · A1"
      progress={0.25}
      contentMaxWidth={840}
      savedStatusText={formatSavedStatus(lastSavedAt)}
      onBack={onBack}
      backDisabled={isSaving}
      secondaryActions={
        <Button
          title="Về trang chủ"
          variant="ghost"
          size="sm"
          leftIcon={Home}
          disabled={isSaving}
          onPress={onNavigateHome}
        />
      }
      primaryAction={{
        title: 'Lưu và tiếp tục',
        icon: Save,
        loading: isSaving,
        onPress: onSaveAndContinue,
      }}
    >
      <Card padding="lg" className="gap-5">
        <View className="flex-row items-center gap-2.5">
          <View className="h-9 w-9 items-center justify-center rounded-input bg-primary-soft">
            <Icon as={UserRound} size={18} color="primary" />
          </View>
          <View className="min-w-0 flex-1">
            <Text variant="h3">7 trường thông tin hành chính</Text>
            <Text className="text-[14.5px] text-muted">
              Đã tự điền sẵn các trường từ bước đăng ký tài khoản và hồ sơ cá nhân.
            </Text>
          </View>
        </View>

        <Divider />

        <View className="gap-4">
          {hisPatientCode ? (
            <TextField
              label="Mã bệnh nhân HIS"
              value={hisPatientCode}
              onChange={onChangeHisCode}
              placeholder="VD: DL-2026-01234"
              hint="Lưu cục bộ cùng bản nháp khai báo để đối chiếu tại quầy."
            />
          ) : null}

          <View className="flex-row items-start gap-5">
            <View className="min-w-0 flex-1">
              <TextField
                label="Họ và tên"
                required
                placeholder="Nguyễn Thị M."
                autoCapitalize="words"
                value={fullName}
                onChange={onChangeFullName}
              />
            </View>
            <View className="min-w-0 flex-1">
              <TextField
                label="Số điện thoại liên hệ"
                keyboardType="phone-pad"
                placeholder="0912345678"
                value={phoneNumber}
                onChange={onChangePhoneNumber}
              />
            </View>
          </View>

          <View className="flex-row items-start gap-5">
            <View className="min-w-0 flex-1">
              <NumberField
                label="Năm sinh"
                placeholder="1991"
                maxLength={4}
                value={yearOfBirth}
                onChange={onChangeYearOfBirth}
              />
            </View>
            <View className="min-w-0 flex-1">
              <RadioGroup
                label="Giới tính"
                direction="row"
                options={GENDER_CHOICES}
                value={gender}
                onChange={onChangeGender}
              />
            </View>
          </View>

          <View className="flex-row items-start gap-5">
            <View className="min-w-0 flex-1">
              <NumberField
                label="Chiều cao (cm)"
                placeholder="158"
                maxLength={3}
                value={heightCm}
                onChange={onChangeHeightCm}
              />
            </View>
            <View className="min-w-0 flex-1">
              <NumberField
                label="Cân nặng (kg)"
                placeholder="52"
                maxLength={3}
                value={weightKg}
                onChange={onChangeWeightKg}
              />
            </View>
          </View>

          <SelectField
            presentation="dialog"
            label="Nghề nghiệp"
            placeholder="Chọn nghề nghiệp"
            value={occupation || null}
            onChange={(v) => onChangeOccupation(v ?? '')}
            options={[...OCCUPATION_OPTIONS]}
          />

          <View className="flex-row items-start gap-2.5 rounded-input bg-surface-2 p-3.5">
            <View className="mt-0.5 shrink-0">
              <Icon as={Info} size={17} color="primary" />
            </View>
            <View className="min-w-0 flex-1 gap-1">
              <Text className="text-[15px] leading-[22px] text-text">
                Dân tộc, địa chỉ, BHYT, người nhà… lấy tự động từ hệ thống HIS — không hỏi lại.
              </Text>
              <Text className="text-[13.5px] leading-[19px] text-muted">
                Chiều cao, cân nặng và mã HIS hiện được lưu cục bộ trên phiên khai báo của bạn.
              </Text>
            </View>
          </View>
        </View>
      </Card>
    </IntakeWebWizardShell>
  );
}
