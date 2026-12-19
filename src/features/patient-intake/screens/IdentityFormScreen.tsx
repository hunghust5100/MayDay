import { useRouter } from 'expo-router';
import { Info } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { OCCUPATION_OPTIONS, useProfile, useUpdateProfile, type PatientProfile } from '@/features/profile';
import { NumberField, RadioGroup, SelectField, TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Button, Card, Icon, Screen, Spinner, Text, toast } from '@/shared/ui';

import { StepProgressHeader } from '../components/StepProgressHeader';
import {
  IdentityFormLoadingWebView,
  IdentityFormWebView,
} from '../components/web/IdentityFormWebView';
import { usePatientIntake } from '../store/PatientIntakeContext';

const GENDER_CHOICES = [
  { value: 'Nam' as const, label: 'Nam' },
  { value: 'Nu' as const, label: 'Nữ' },
];

function IdentityFormBody({ profile }: { profile: PatientProfile | null }) {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { draft, lastSavedAt, patchIdentity, setLastRoute } = usePatientIntake();
  const updateProfile = useUpdateProfile();

  const [fullName, setFullName] = useState(
    () => draft.identity.fullName || profile?.full_name || '',
  );
  const [yearOfBirth, setYearOfBirth] = useState<number | null>(
    () => draft.identity.yearOfBirth ?? profile?.year_of_birth ?? null,
  );
  const [gender, setGender] = useState<'Nam' | 'Nu' | null>(
    () =>
      draft.identity.gender ??
      (profile?.gender === 'Nam' || profile?.gender === 'Nu' ? profile.gender : null),
  );
  const [phoneNumber, setPhoneNumber] = useState(
    () => draft.identity.phoneNumber || profile?.phone || '',
  );
  const [heightCm, setHeightCm] = useState<number | null>(() => draft.identity.heightCm);
  const [weightKg, setWeightKg] = useState<number | null>(() => draft.identity.weightKg);
  const [occupation, setOccupation] = useState(
    () => draft.identity.occupation || profile?.career || '',
  );

  const handleSaveAndContinue = async () => {
    if (!fullName.trim()) {
      toast.error('Vui lòng nhập họ và tên.');
      return;
    }

    patchIdentity({
      fullName: fullName.trim(),
      yearOfBirth,
      gender,
      phoneNumber: phoneNumber.trim(),
      heightCm,
      weightKg,
      occupation,
    });

    try {
      await updateProfile.mutateAsync({
        full_name: fullName.trim(),
        year_of_birth: yearOfBirth ?? undefined,
        gender: gender ?? undefined,
        career: occupation || undefined,
      });
    } catch (error) {
      toast.error(`Chưa đồng bộ được hồ sơ lên máy chủ: ${getErrorMessage(error)}`);
      return;
    }

    setLastRoute('/patient/intake/classify');
    toast.success('Đã lưu thông tin định danh.');
    router.replace('/patient/intake/classify');
  };

  if (isDesktopWeb) {
    return (
      <IdentityFormWebView
        hisPatientCode={draft.identity.hisPatientCode}
        onChangeHisCode={(hisPatientCode) => patchIdentity({ hisPatientCode })}
        fullName={fullName}
        onChangeFullName={setFullName}
        yearOfBirth={yearOfBirth}
        onChangeYearOfBirth={setYearOfBirth}
        gender={gender}
        onChangeGender={setGender}
        phoneNumber={phoneNumber}
        onChangePhoneNumber={setPhoneNumber}
        heightCm={heightCm}
        onChangeHeightCm={setHeightCm}
        weightKg={weightKg}
        onChangeWeightKg={setWeightKg}
        occupation={occupation}
        onChangeOccupation={setOccupation}
        isSaving={updateProfile.isPending}
        lastSavedAt={lastSavedAt}
        onSaveAndContinue={() => void handleSaveAndContinue()}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        onNavigateHome={() => router.replace('/patient')}
      />
    );
  }

  return (
    <Screen
      header={
        <StepProgressHeader
          stepLabel="THÔNG TIN HÀNH CHÍNH"
          progress={0.25}
          refTag="BA MẠN · A1"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        />
      }
      footer={
        <View className="gap-2">
          <Button
            title="Lưu và tiếp tục"
            fullWidth
            loading={updateProfile.isPending}
            onPress={() => void handleSaveAndContinue()}
          />
          <Button
            title="Về trang chủ"
            variant="ghost"
            fullWidth
            disabled={updateProfile.isPending}
            onPress={() => router.replace('/patient')}
          />
        </View>
      }
    >
      <View className="gap-4 pb-6 pt-2">
        <View className="gap-1">
          <Text variant="h1" className="text-[22px] leading-[30px]">
            Thông tin định danh bệnh nhân
          </Text>
          <Text tone="muted" className="text-[15px]">
            Kiểm tra và bổ sung nhanh các thông tin cơ bản trước khi khai báo triệu chứng.
          </Text>
        </View>

        <Card padding="lg" className="gap-4">
          {draft.identity.hisPatientCode ? (
            <TextField
              label="Mã bệnh nhân HIS"
              value={draft.identity.hisPatientCode}
              onChange={(hisPatientCode) => patchIdentity({ hisPatientCode })}
              placeholder="VD: DL-2026-01234"
            />
          ) : null}

          <TextField
            label="Họ và tên"
            required
            placeholder="Nguyễn Thị M."
            autoCapitalize="words"
            value={fullName}
            onChange={setFullName}
          />

          <View className="flex-row gap-3">
            <View className="flex-1">
              <NumberField
                label="Năm sinh"
                placeholder="1991"
                maxLength={4}
                value={yearOfBirth}
                onChange={setYearOfBirth}
              />
            </View>
            <View className="flex-1">
              <RadioGroup
                label="Giới tính"
                direction="row"
                options={GENDER_CHOICES}
                value={gender}
                onChange={setGender}
              />
            </View>
          </View>

          <TextField
            label="Số điện thoại liên hệ"
            keyboardType="phone-pad"
            placeholder="0912345678"
            value={phoneNumber}
            onChange={setPhoneNumber}
          />

          <View className="flex-row gap-3">
            <View className="flex-1">
              <NumberField
                label="Chiều cao (cm)"
                placeholder="158"
                maxLength={3}
                value={heightCm}
                onChange={setHeightCm}
              />
            </View>
            <View className="flex-1">
              <NumberField
                label="Cân nặng (kg)"
                placeholder="52"
                maxLength={3}
                value={weightKg}
                onChange={setWeightKg}
              />
            </View>
          </View>

          <SelectField
            label="Nghề nghiệp"
            placeholder="Chọn nghề nghiệp"
            value={occupation || null}
            onChange={(v) => setOccupation(v ?? '')}
            options={[...OCCUPATION_OPTIONS]}
          />

          <View className="flex-row items-start gap-2 rounded-input bg-surface-2 p-3">
            <View className="mt-0.5 shrink-0">
              <Icon as={Info} size={16} color="primary" />
            </View>
            <Text variant="caption" tone="muted" className="flex-1 text-[14px] leading-[20px]">
              Dân tộc, địa chỉ, BHYT, người nhà… lấy tự động từ hệ thống HIS — không hỏi lại.
            </Text>
          </View>
        </Card>
      </View>
    </Screen>
  );
}

/** Màn 1.2 (bên phải Slide 4): Xác nhận thông tin định danh sau Sign-up hoặc trước khi khai báo. */
export function IdentityFormScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { data: profile, isLoading } = useProfile();

  if (isLoading && !profile) {
    if (isDesktopWeb) {
      return <IdentityFormLoadingWebView onNavigateHome={() => router.replace('/patient')} />;
    }
    return (
      <Screen header={<StepProgressHeader stepLabel="THÔNG TIN HÀNH CHÍNH" progress={0.25} />}>
        <Spinner className="mt-10" />
      </Screen>
    );
  }

  return <IdentityFormBody profile={profile ?? null} />;
}
