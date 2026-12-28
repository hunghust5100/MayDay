import { ArrowLeft, Save, UserPlus, UserRound } from 'lucide-react-native';
import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { ScrollView, View } from 'react-native';

import { OCCUPATION_OPTIONS } from '@/features/profile';
import { GENDER_OPTIONS } from '@/shared/constants';
import {
  DateField,
  FormField,
  NumberField,
  PasswordField,
  PhoneField,
  RadioGroup,
  SelectField,
  TextField,
} from '@/shared/form';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  Icon,
  Text,
  WebPageHeader,
  WebStickyActionBar,
} from '@/shared/ui';

import type { PatientFormValues } from '../../schemas';

export type PatientCreateWebViewProps = {
  allowed: boolean;
  control: Control<PatientFormValues>;
  isDirty: boolean;
  isPending: boolean;
  onSubmit: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigatePatients: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Thêm bệnh nhân Desktop Web (form 2 cột + WebStickyActionBar). */
export function PatientCreateWebView({
  allowed,
  control,
  isDirty,
  isPending,
  onSubmit,
  onBack,
  onNavigateHome,
  onNavigatePatients,
  confirmDialog,
}: PatientCreateWebViewProps) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1120px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Bệnh nhân', onPress: onNavigatePatients },
              { label: 'Thêm bệnh nhân' },
            ]}
            title="Thêm bệnh nhân mới"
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

          {!allowed ? (
            <Card padding="lg">
              <EmptyState title="Bạn không có quyền tạo bệnh nhân" />
            </Card>
          ) : (
            <>
              <Card padding="lg" className="gap-5">
                <View className="flex-row items-center gap-2">
                  <Icon as={UserPlus} size={18} color="primary" />
                  <Text variant="h3">Thông tin tài khoản</Text>
                </View>
                <Divider />

                <View className="gap-4">
                  <View className="flex-row items-start gap-5">
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="full_name"
                        render={(field) => <TextField label="Họ và tên" required {...field} />}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="phone"
                        render={(field) => <PhoneField label="Số điện thoại" required {...field} />}
                      />
                    </View>
                  </View>

                  <View className="flex-row items-start gap-5">
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="password"
                        render={(field) => (
                          <PasswordField label="Mật khẩu khởi tạo" required {...field} />
                        )}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="year_of_birth"
                        render={(field) => (
                          <NumberField label="Năm sinh" maxLength={4} {...field} />
                        )}
                      />
                    </View>
                  </View>

                  <FormField
                    control={control}
                    name="gender"
                    render={(field) => (
                      <RadioGroup label="Giới tính" options={GENDER_OPTIONS} {...field} />
                    )}
                  />
                </View>
              </Card>

              <Card padding="lg" className="gap-5">
                <View className="flex-row items-center gap-2">
                  <Icon as={UserRound} size={18} color="primary" />
                  <Text variant="h3">Thông tin hành chính, BHYT & Người nhà (tùy chọn)</Text>
                </View>
                <Divider />

                <View className="gap-4">
                  <View className="flex-row items-start gap-5">
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="career"
                        render={({ value, onChange, error }) => (
                          <SelectField
                            presentation="dialog"
                            label="Nghề nghiệp"
                            placeholder="Chọn nghề nghiệp"
                            value={value || null}
                            onChange={(next) => onChange(next ?? '')}
                            options={[...OCCUPATION_OPTIONS]}
                            error={error}
                          />
                        )}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="ethnic"
                        render={(field) => <TextField label="Dân tộc" {...field} />}
                      />
                    </View>
                  </View>

                  <View className="flex-row items-start gap-5">
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="hamlet_address"
                        render={(field) => <TextField label="Thôn / xóm / số nhà" {...field} />}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="commune_address"
                        render={(field) => <TextField label="Xã / phường" {...field} />}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="city_address"
                        render={(field) => <TextField label="Tỉnh / thành phố" {...field} />}
                      />
                    </View>
                  </View>

                  <View className="flex-row items-start gap-5">
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="health_insurance_number"
                        render={(field) => <TextField label="Số thẻ BHYT" {...field} />}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="health_insurance_validate"
                        render={(field) => <DateField label="Hạn BHYT" {...field} />}
                      />
                    </View>
                  </View>

                  <View className="flex-row items-start gap-5">
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="next_of_kin_name"
                        render={(field) => <TextField label="Họ tên người nhà" {...field} />}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <FormField
                        control={control}
                        name="next_of_kin_phone"
                        render={(field) => <PhoneField label="SĐT người nhà" {...field} />}
                      />
                    </View>
                  </View>
                </View>
              </Card>
            </>
          )}
        </View>
      </ScrollView>

      {allowed ? (
        <WebStickyActionBar
          mode="static"
          maxWidth={1120}
          statusText={isDirty ? 'Có thay đổi chưa lưu' : 'Nhập thông tin bệnh nhân mới'}
          statusTone={isDirty ? 'warning' : 'neutral'}
        >
          <Button title="Hủy" variant="outline" size="sm" disabled={isPending} onPress={onBack} />
          <Button
            title="Tạo bệnh nhân"
            size="sm"
            leftIcon={Save}
            loading={isPending}
            onPress={onSubmit}
          />
        </WebStickyActionBar>
      ) : null}

      {confirmDialog}
    </View>
  );
}
