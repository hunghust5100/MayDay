import { useRouter } from 'expo-router';
import { Info } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { consumePostAuthRedirect } from '@/core/auth';
import { OCCUPATION_OPTIONS, useProfile, useUpdateProfile, type PatientProfile, type UpdateProfileRequest } from '@/features/profile';
import { NumberField, RadioGroup, rules, SelectField, TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Button, Card, ErrorState, Icon, Screen, Spinner, Text, toast } from '@/shared/ui';
import { normalizePhone } from '@/shared/utils';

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

function IdentityFormBody({ profile }: { profile: PatientProfile }) {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { draft, lastSavedAt, patchIdentity, setLastRoute } = usePatientIntake();
  const updateProfile = useUpdateProfile();

  const [fullName, setFullName] = useState(profile.full_name || draft.identity.fullName);
  const [yearOfBirth, setYearOfBirth] = useState(profile.year_of_birth ?? draft.identity.yearOfBirth);
  const [gender, setGender] = useState<'Nam' | 'Nu' | null>(
    profile.gender === 'Nam' || profile.gender === 'Nu' ? profile.gender : draft.identity.gender,
  );
  const [phoneNumber, setPhoneNumber] = useState(profile.phone || draft.identity.phoneNumber);
  const [heightCm, setHeightCm] = useState<number | null>(() => draft.identity.heightCm);
  const [weightKg, setWeightKg] = useState<number | null>(() => draft.identity.weightKg);
  const [occupation, setOccupation] = useState(profile.career ?? draft.identity.occupation);

  const handleSaveAndContinue = async () => {
    if (draft.identity.visitMode === 'with_his' && !draft.identity.hisPatientCode.trim()) {
      toast.error('Vui lòng nhập mã bệnh nhân HIS.');
      return;
    }
    if (!fullName.trim()) {
      toast.error('Vui lòng nhập họ và tên.');
      return;
    }

    // API chỉ trả năm sinh. Không gửi lại ngày 01/01 nếu bệnh nhân không đổi năm.
    const changes: UpdateProfileRequest = {};
    if (fullName.trim() !== profile.full_name) changes.full_name = fullName.trim();
    if (yearOfBirth !== profile.year_of_birth) {
      const result = rules.yearOfBirth().safeParse(yearOfBirth);
      if (!result.success) {
        toast.error(result.error.issues[0].message);
        return;
      }
      changes.year_of_birth = result.data;
    }
    if (gender && gender !== profile.gender) changes.gender = gender;
    const phone = normalizePhone(phoneNumber);
    if (phone !== normalizePhone(profile.phone ?? '')) {
      const result = rules.phone().safeParse(phone);
      if (!result.success) {
        toast.error(result.error.issues[0].message);
        return;
      }
      changes.phone = phone;
    }
    if (occupation && occupation !== profile.career) changes.career = occupation;

    if (Object.keys(changes).length) {
      try {
        await updateProfile.mutateAsync(changes);
      } catch (error) {
        toast.error(`Chưa lưu được hồ sơ. ${getErrorMessage(error)}`);
        return;
      }
    }

    patchIdentity({
      hisPatientCode: draft.identity.hisPatientCode.trim(),
      fullName: fullName.trim(),
      yearOfBirth,
      gender,
      phoneNumber: phone,
      heightCm,
      weightKg,
      occupation,
    });
    setLastRoute('/patient/intake/classify');
    toast.success('Đã lưu thông tin định danh.');
    router.replace('/patient/intake/classify');
  };

  if (isDesktopWeb) {
    return (
      <IdentityFormWebView
        showHisCode={draft.identity.visitMode === 'with_his' || !!draft.identity.hisPatientCode}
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
          stepLabel="BƯỚC 1/4 · ĐỊNH DANH"
          progress={0.25}
          savedLabel={null}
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
            Kiểm tra thông tin trước khi chuyển sang bước 2 để mô tả tổn thương.
          </Text>
        </View>

        <Card padding="lg" className="gap-4">
          {draft.identity.visitMode === 'with_his' || draft.identity.hisPatientCode ? (
            <TextField
              label="Mã bệnh nhân HIS"
              required={draft.identity.visitMode === 'with_his'}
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
              Mã HIS, chiều cao và cân nặng chỉ lưu trong bản nháp trên thiết bị này.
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
  const { data: profile, isLoading, refetch } = useProfile();

  // Chỉ xóa đích đăng ký khi màn đích đã thực sự gắn vào cây điều hướng.
  useEffect(() => {
    consumePostAuthRedirect();
  }, []);
  const { hydrated } = usePatientIntake();
  if (!hydrated || (isLoading && !profile)) {
    if (isDesktopWeb) {
      return <IdentityFormLoadingWebView onNavigateHome={() => router.replace('/patient')} />;
    }
    return (
      <Screen header={<StepProgressHeader stepLabel="BƯỚC 1/4 · ĐỊNH DANH" progress={0.25} />}>
        <Spinner className="mt-10" />
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen header={<StepProgressHeader stepLabel="BƯỚC 1/4 · ĐỊNH DANH" progress={0.25}
        savedLabel={null} onBack={() => router.canGoBack() ? router.back() : router.replace('/patient')} />}>
        <ErrorState title="Chưa tải được hồ sơ" onRetry={() => void refetch()} />
      </Screen>
    );
  }
  return <IdentityFormBody key={profile.user_id} profile={profile} />;
}
