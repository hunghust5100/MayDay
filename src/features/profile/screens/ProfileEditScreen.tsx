import { useRouter } from 'expo-router';
import { Camera, Phone, UserRound } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useFormState } from 'react-hook-form';
import { Pressable, View, type TextInputInstance } from 'react-native';
import { z } from 'zod';

import { getErrorMessage } from '@/core/api';
import { DateField, FormField, NumberField, RadioGroup, rules, SelectField, TextField, useZodForm } from '@/shared/form';
import { GENDER_OPTIONS, normalizeGender } from '@/shared/constants';
import { useUnsavedChangesGuard, useLayoutMode } from '@/shared/hooks';
import { AppHeader, Avatar, Button, Card, ErrorState, Screen, Spinner, Text, toast } from '@/shared/ui';
import { isValidPhone } from '@/shared/utils';

import { AvatarPickerSheet } from '../components/AvatarPickerSheet';
import { PatientProfileEditWebFallback, PatientProfileEditWebView } from '../components/web/PatientProfileEditWebView';
import { useProfile, useUpdateAvatar, useUpdateProfile } from '../hooks/useProfile';
import { normalizeOccupation, OCCUPATION_OPTIONS, type PatientProfile } from '../types';

const text = () => z.string().trim();

const schema = z.object({
  full_name: rules.required('họ và tên'),
  gender: z.enum(['Nam', 'Nu', 'male', 'female', 'other']).nullable(),
  year_of_birth: rules.yearOfBirth().nullable(),
  ethnic: text(),
  career: text(),
  work_place: text(),
  hamlet_address: text(),
  commune_address: text(),
  city_address: text(),
  health_insurance_number: text(),
  health_insurance_validate: z.string().nullable(),
  next_of_kin_name: text(),
  next_of_kin_phone: text().refine((v) => v === '' || isValidPhone(v), 'Số điện thoại không hợp lệ'),
});

type FormValues = z.input<typeof schema>;

const toForm = (p: PatientProfile): FormValues => ({
  full_name: p.full_name,
  gender: normalizeGender(p.gender) ?? null,
  year_of_birth: p.year_of_birth,
  ethnic: p.ethnic ?? '',
  career: normalizeOccupation(p.career) ?? '',
  work_place: p.work_place ?? '',
  hamlet_address: p.hamlet_address ?? '',
  commune_address: p.commune_address ?? '',
  city_address: p.city_address ?? '',
  health_insurance_number: p.health_insurance_number ?? '',
  health_insurance_validate: p.health_insurance_validate,
  next_of_kin_name: p.next_of_kin_name ?? '',
  next_of_kin_phone: p.next_of_kin_phone ?? '',
});

function SectionTitle({ children }: { children: string }) {
  return (
    <Text variant="h3" className="mt-4">
      {children}
    </Text>
  );
}

function EditForm({ profile }: { profile: PatientProfile }) {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const update = useUpdateProfile();
  const updateAvatar = useUpdateAvatar();
  const [avatarSheet, setAvatarSheet] = useState(false);
  const form = useZodForm(schema, { defaultValues: toForm(profile) });
  const { control } = form;
  const { isDirty } = useFormState({ control });
  const { confirmDialog, allowExit } = useUnsavedChangesGuard(isDirty);
  const refs = useRef<Partial<Record<keyof FormValues, TextInputInstance | null>>>({});
  const setRef = (key: keyof FormValues) => (node: TextInputInstance | null) => {
    refs.current[key] = node;
  };

  const submit = form.handleSubmit((values) => {
    // Chuỗi rỗng → null (xóa giá trị); API là cập nhật một phần nên gửi đủ để đơn giản.
    const body = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === '' ? null : v]));
    update.mutate(body, {
      onSuccess: () => {
        allowExit();
        toast.success('Đã cập nhật hồ sơ.');
        router.back();
      },
    });
  });

  if (isDesktopWeb) {
    return (
      <PatientProfileEditWebView
        profile={profile}
        control={control}
        isDirty={isDirty}
        isSubmitting={update.isPending}
        avatarPending={updateAvatar.isPending}
        avatarModalOpen={avatarSheet}
        onOpenAvatarModal={() => setAvatarSheet(true)}
        onCloseAvatarModal={() => setAvatarSheet(false)}
        onSelectAvatar={(file) => updateAvatar.mutate(file)}
        onSubmit={() => void submit()}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient/profile'))}
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateProfile={() => router.navigate('/patient/profile')}
        confirmDialog={confirmDialog}
      />
    );
  }

  const textField = (name: keyof FormValues, label: string, placeholder?: string, nextKey?: keyof FormValues) => (
    <FormField
      control={control}
      name={name}
      render={(field) => (
        <TextField
          ref={setRef(name)}
          label={label}
          placeholder={placeholder}
          returnKeyType={nextKey ? 'next' : 'done'}
          submitBehavior={nextKey ? 'submit' : 'blurAndSubmit'}
          onSubmitEditing={nextKey ? () => refs.current[nextKey]?.focus() : undefined}
          {...field}
          value={(field.value as string) ?? ''}
        />
      )}
    />
  );

  return (
    <Screen
      header={<AppHeader title="Sửa hồ sơ" onBack={() => router.canGoBack() ? router.back() : router.replace('/patient/account')} />}
      footer={<Button title="Lưu thay đổi" fullWidth loading={update.isPending} onPress={() => submit()} />}>
      <View className="gap-[18px] pb-4">
        <Card padding="lg" className="flex-row items-center gap-4">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đổi ảnh đại diện"
            disabled={updateAvatar.isPending}
            onPress={() => setAvatarSheet(true)}
            className="active:opacity-80"
          >
            <Avatar uri={profile.avatar_url} name={profile.full_name} size="lg" />
          </Pressable>
          <View className="flex-1 gap-2">
            <Text variant="label">Ảnh đại diện</Text>
            <Button
              title={updateAvatar.isPending ? 'Đang cập nhật…' : 'Đổi ảnh đại diện'}
              size="sm"
              variant="soft"
              leftIcon={Camera}
              disabled={updateAvatar.isPending}
              onPress={() => setAvatarSheet(true)}
            />
          </View>
        </Card>
        <SectionTitle>Thông tin cơ bản</SectionTitle>
        <FormField
          control={control}
          name="full_name"
          render={(field) => (
            <TextField
              label="Họ và tên"
              required
              leftIcon={UserRound}
              autoCapitalize="words"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => refs.current.year_of_birth?.focus()}
              {...field}
            />
          )}
        />
        <FormField
          control={control}
          name="gender"
          render={({ value, onChange, error }) => (
            <RadioGroup label="Giới tính" direction="row" options={GENDER_OPTIONS} value={value} onChange={onChange} error={error} />
          )}
        />
        <FormField
          control={control}
          name="year_of_birth"
          render={(field) => (
            <NumberField
              ref={setRef('year_of_birth')}
              label="Năm sinh"
              placeholder="VD: 1990"
              maxLength={4}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => refs.current.ethnic?.focus()}
              {...field}
            />
          )}
        />
        {textField('ethnic', 'Dân tộc', 'VD: Kinh', 'hamlet_address')}
        <FormField
          control={control}
          name="career"
          render={({ value, onChange, error }) => (
            <SelectField
              label="Nghề nghiệp"
              placeholder="Chọn nghề nghiệp"
              value={value || null}
              onChange={(next) => onChange(next ?? '')}
              options={[...OCCUPATION_OPTIONS]}
              error={error}
            />
          )}
        />

        <SectionTitle>Địa chỉ</SectionTitle>
        {textField('hamlet_address', 'Thôn / xóm / số nhà', undefined, 'commune_address')}
        {textField('commune_address', 'Xã / phường', undefined, 'city_address')}
        {textField('city_address', 'Tỉnh / thành phố', undefined, 'health_insurance_number')}

        <SectionTitle>Bảo hiểm y tế</SectionTitle>
        {textField('health_insurance_number', 'Số thẻ BHYT', undefined, 'next_of_kin_name')}
        <FormField
          control={control}
          name="health_insurance_validate"
          render={(field) => <DateField label="Hạn sử dụng thẻ" {...field} />}
        />

        <SectionTitle>Người nhà</SectionTitle>
        {textField('next_of_kin_name', 'Họ tên người nhà', undefined, 'next_of_kin_phone')}
        <FormField
          control={control}
          name="next_of_kin_phone"
          render={(field) => (
            <TextField
              ref={setRef('next_of_kin_phone')}
              label="Số điện thoại người nhà"
              leftIcon={Phone}
              keyboardType="phone-pad"
              maxLength={10}
              returnKeyType="done"
              {...field}
            />
          )}
        />
      </View>
      <AvatarPickerSheet
        visible={avatarSheet}
        hasAvatar={Boolean(profile.avatar_url)}
        loading={updateAvatar.isPending}
        onClose={() => setAvatarSheet(false)}
        onSelect={(file) => updateAvatar.mutate(file)}
      />
      {confirmDialog}
    </Screen>
  );
}

/** profile02 — Bệnh nhân sửa hồ sơ. */
export function ProfileEditScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const { data: profile, error, refetch, isLoading } = useProfile();
  if (profile) return <EditForm profile={profile} />;
  if (isDesktopWeb) {
    return (
      <PatientProfileEditWebFallback
        isLoading={isLoading}
        errorMessage={error ? getErrorMessage(error) : undefined}
        onRetry={() => void refetch()}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient/profile'))}
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateProfile={() => router.navigate('/patient/profile')}
      />
    );
  }
  return (
    <Screen header={<AppHeader title="Sửa hồ sơ" onBack={() => router.canGoBack() ? router.back() : router.replace('/patient/account')} />}>
      {isLoading ? <Spinner className="mt-10" /> : <ErrorState fill description={getErrorMessage(error)} onRetry={() => refetch()} />}
    </Screen>
  );
}
