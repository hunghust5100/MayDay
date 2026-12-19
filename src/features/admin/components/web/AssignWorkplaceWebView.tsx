import { ArrowLeft, Building2, Hospital, Save } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import {
  Button,
  Card,
  Divider,
  ErrorState,
  Icon,
  Spinner,
  Text,
  WebPageHeader,
  WebStickyActionBar,
} from '@/shared/ui';

import type { Staff } from '../../types';
import { WorkplaceFields, type WorkplaceValue } from '../WorkplaceFields';
import { useWorkplaceText } from '../WorkplaceText';

export type AssignWorkplaceWebViewProps = {
  staff: Staff;
  value: WorkplaceValue;
  onChange: (next: WorkplaceValue) => void;
  errors: Partial<Record<keyof WorkplaceValue, string>>;
  dirty: boolean;
  isPending: boolean;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateUsers: () => void;
  onNavigateUserDetail: () => void;
  onSubmit: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Phân công công tác Desktop Web (route trực tiếp `/admin/users/[id]/assign`). */
export function AssignWorkplaceWebView({
  staff,
  value,
  onChange,
  errors,
  dirty,
  isPending,
  onBack,
  onNavigateHome,
  onNavigateUsers,
  onNavigateUserDetail,
  onSubmit,
  confirmDialog,
}: AssignWorkplaceWebViewProps) {
  const currentWorkplace = useWorkplaceText(staff.branch_id);
  const currentBranchText = staff.branch_name || currentWorkplace?.branch;

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[960px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Người dùng', onPress: onNavigateUsers },
              { label: staff.full_name, onPress: onNavigateUserDetail },
              { label: 'Phân công công tác' },
            ]}
            title="Phân công công tác"
            subtitle="Chọn chi nhánh công tác cho nhân viên y tế."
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

          <Card padding="lg" className="gap-5">
            <View className="flex-row items-center gap-2">
              <Icon as={Building2} size={18} color="primary" />
              <Text variant="h3">Thông tin phân công</Text>
            </View>
            <Divider />

            <View className="flex-row items-start gap-6">
              <View className="min-w-0 flex-1 gap-3 rounded-input border border-border bg-bg p-4">
                <View>
                  <Text variant="tiny" tone="muted">
                    Nhân viên
                  </Text>
                  <Text variant="h3" className="mt-0.5">
                    {staff.full_name}
                  </Text>
                </View>
                <Divider />
                <View className="flex-row items-center gap-3">
                  <View className="h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
                    <Icon as={Hospital} size={18} color="primary-strong" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text variant="tiny" tone="muted">
                      Chi nhánh hiện tại
                    </Text>
                    <Text variant="caption" weight="semibold">
                      {currentBranchText || 'Chưa phân công'}
                    </Text>
                  </View>
                </View>
              </View>

              <View className="min-w-0 flex-1">
                <WorkplaceFields
                  presentation="dialog"
                  value={value}
                  onChange={onChange}
                  errors={errors}
                />
              </View>
            </View>
          </Card>
        </View>
      </ScrollView>

      <WebStickyActionBar
        mode="static"
        maxWidth={960}
        statusText={dirty ? 'Có thay đổi chưa lưu' : 'Chưa có thay đổi'}
        statusTone={dirty ? 'warning' : 'neutral'}
      >
        <Button title="Hủy" variant="outline" size="sm" disabled={isPending} onPress={onBack} />
        <Button
          title="Lưu phân công"
          size="sm"
          leftIcon={Save}
          loading={isPending}
          onPress={onSubmit}
        />
      </WebStickyActionBar>

      {confirmDialog}
    </View>
  );
}

export function AssignWorkplaceWebFallback({
  isLoading,
  errorTitle,
  errorDescription,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateUsers,
}: {
  isLoading: boolean;
  errorTitle?: string;
  errorDescription?: string;
  onRetry: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateUsers: () => void;
}) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-8 py-7 xl:px-10">
        <View className="mx-auto w-full max-w-[960px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Người dùng', onPress: onNavigateUsers },
              { label: 'Phân công công tác' },
            ]}
            title="Phân công công tác"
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
          <Card padding="lg" className="items-center py-12">
            {isLoading ? (
              <Spinner />
            ) : (
              <ErrorState title={errorTitle} description={errorDescription} onRetry={onRetry} />
            )}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}
