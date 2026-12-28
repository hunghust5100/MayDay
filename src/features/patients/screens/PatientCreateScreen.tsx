import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { useFormState } from 'react-hook-form';
import { View, type TextInputInstance } from 'react-native';
import { applyFieldErrors } from '@/core/api';
import { canCreatePatient, useSession } from '@/core/auth';
import { OCCUPATION_OPTIONS } from '@/features/profile';
import { GENDER_OPTIONS } from '@/shared/constants';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import {
  DateField,
  FormField,
  NumberField,
  PasswordField,
  PhoneField,
  RadioGroup,
  SelectField,
  TextField,
  useZodForm,
} from '@/shared/form';
import { AppHeader, Button, Card, EmptyState, Screen, Text, toast } from '@/shared/ui';
import { PatientCreateWebView } from '../components/web/PatientCreateWebView';
import { useCreatePatient } from '../hooks/usePatients';
import { patientSchema } from '../schemas';

const EXTRA_FIELDS = [
  ['ethnic', 'Dân tộc'],
  ['hamlet_address', 'Thôn / xóm / số nhà'],
  ['commune_address', 'Xã / phường'],
  ['city_address', 'Tỉnh / thành phố'],
  ['health_insurance_number', 'Số thẻ BHYT'],
  ['next_of_kin_name', 'Họ tên người nhà'],
] as const;
export function PatientCreateScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const client = useQueryClient();
  const create = useCreatePatient();
  const { user } = useSession();
  const phoneRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const yearRef = useRef<TextInputInstance>(null);
  const extraRefs = useRef<(TextInputInstance | null)[]>([]);
  const kinPhoneRef = useRef<TextInputInstance>(null);
  const form = useZodForm(patientSchema, {
    defaultValues: {
      full_name: '',
      phone: '',
      password: '',
      gender: null,
      year_of_birth: null,
      career: '',
      ethnic: '',
      hamlet_address: '',
      commune_address: '',
      city_address: '',
      work_place: '',
      health_insurance_number: '',
      health_insurance_validate: null,
      next_of_kin_name: '',
      next_of_kin_phone: '',
    },
  });
  const { isDirty } = useFormState({ control: form.control });
  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(isDirty);
  const submit = form.handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: (patient) => {
        allowExit();
        client.setQueryData(['patients', 'selected', patient.user_id], patient);
        toast.success('Đã tạo bệnh nhân.');
        router.replace(`/doctor/patients/${patient.user_id}`);
      },
      onError: (e) =>
        applyFieldErrors(e, form.setError, {
          '1005': ['phone', 'Số điện thoại đã được đăng ký'],
          '3006': ['phone', 'Số điện thoại đã được đăng ký'],
          '2004': ['phone', 'Số điện thoại không hợp lệ'],
        }),
    }),
  );
  const allowed = Boolean(user && canCreatePatient(user.role_id, user.role_name));
  const goBack = () =>
    guardAction(() => (router.canGoBack() ? router.back() : router.replace('/doctor/patients')));

  if (isDesktopWeb) {
    return (
      <PatientCreateWebView
        allowed={allowed}
        control={form.control}
        isDirty={isDirty}
        isPending={create.isPending}
        onSubmit={() => submit()}
        onBack={goBack}
        onNavigateHome={() => guardAction(() => router.navigate('/doctor'))}
        onNavigatePatients={() => guardAction(() => router.navigate('/doctor/patients'))}
        confirmDialog={confirmDialog}
      />
    );
  }
  if (!allowed)
    return (
      <Screen header={<AppHeader title="Thêm bệnh nhân" onBack={goBack} />}>
        <EmptyState title="Bạn không có quyền tạo bệnh nhân" />
      </Screen>
    );
  return (
    <Screen
      header={<AppHeader title="Thêm bệnh nhân" onBack={goBack} />}
      footer={<Button title="Tạo bệnh nhân" loading={create.isPending} fullWidth onPress={() => submit()} />}
    >
      <View className="gap-4 pb-6">
        <Card padding="md" className="gap-3">
          <Text variant="h3">Thông tin tài khoản</Text>
          <FormField
            control={form.control}
            name="full_name"
            render={(field) => (
              <TextField
                label="Họ và tên"
                required
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => phoneRef.current?.focus()}
                {...field}
              />
            )}
          />
          <FormField
            control={form.control}
            name="phone"
            render={(field) => (
              <PhoneField
                ref={phoneRef}
                label="Số điện thoại"
                required
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordRef.current?.focus()}
                {...field}
              />
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={(field) => (
              <PasswordField
                ref={passwordRef}
                label="Mật khẩu khởi tạo"
                required
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => yearRef.current?.focus()}
                {...field}
              />
            )}
          />
          <FormField
            control={form.control}
            name="gender"
            render={(field) => <RadioGroup label="Giới tính" options={GENDER_OPTIONS} {...field} />}
          />
          <FormField
            control={form.control}
            name="year_of_birth"
            render={(field) => (
              <NumberField
                ref={yearRef}
                label="Năm sinh"
                maxLength={4}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => extraRefs.current[0]?.focus()}
                {...field}
              />
            )}
          />
        </Card>

        <Card padding="md" className="gap-3">
          <Text variant="h3">Hành chính, BHYT & Người nhà (tùy chọn)</Text>
          <FormField
            control={form.control}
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
          {EXTRA_FIELDS.map(([name, label], index) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={(field) => (
                <TextField
                  ref={(node) => {
                    extraRefs.current[index] = node;
                  }}
                  label={label}
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() =>
                    index + 1 < EXTRA_FIELDS.length
                      ? extraRefs.current[index + 1]?.focus()
                      : kinPhoneRef.current?.focus()
                  }
                  {...field}
                />
              )}
            />
          ))}
          <FormField
            control={form.control}
            name="next_of_kin_phone"
            render={(field) => <PhoneField ref={kinPhoneRef} label="SĐT người nhà" {...field} />}
          />
          <FormField
            control={form.control}
            name="health_insurance_validate"
            render={(field) => <DateField label="Hạn BHYT" {...field} />}
          />
        </Card>
      </View>
      {confirmDialog}
    </Screen>
  );
}
