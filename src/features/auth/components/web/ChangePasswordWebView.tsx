import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, Info, Lock } from 'lucide-react-native';
import { useContext, useRef, type ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { ScrollView, View, type TextInputInstance } from 'react-native';
import type { z } from 'zod';

import { FormField, PasswordField } from '@/shared/form';
import { shadowStyle } from '@/shared/theme';
import {
  Button,
  Card,
  Divider,
  Icon,
  ScreenNoticeContext,
  Text,
  WebPageHeader,
  useDesktopShell,
} from '@/shared/ui';

import type { changePasswordSchema } from '../../schemas';

export type ChangePasswordWebViewProps = {
  control: Control<z.input<typeof changePasswordSchema>>;
  homeLabel: string;
  accountLabel: string;
  isPending: boolean;
  onNavigateHome: () => void;
  onNavigateAccount: () => void;
  onBack: () => void;
  onSubmit: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Đổi mật khẩu Desktop Web (card trung tâm + WebPageHeader có breadcrumb theo vai trò). */
export function ChangePasswordWebView({
  control,
  homeLabel,
  accountLabel,
  isPending,
  onNavigateHome,
  onNavigateAccount,
  onBack,
  onSubmit,
  confirmDialog,
}: ChangePasswordWebViewProps) {
  const { isInDesktopShell } = useDesktopShell();
  const notice = useContext(ScreenNoticeContext);
  const newPasswordRef = useRef<TextInputInstance>(null);
  const confirmPasswordRef = useRef<TextInputInstance>(null);

  return (
    <View className="flex-1 bg-bg">
      {!isInDesktopShell && (
        <>
          <StatusBar style="dark" />
          {notice}
        </>
      )}

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[720px]">
          <WebPageHeader
            breadcrumbs={[
              { label: homeLabel, onPress: onNavigateHome },
              { label: accountLabel, onPress: onNavigateAccount },
              { label: 'Đổi mật khẩu' },
            ]}
            title="Đổi mật khẩu"
            subtitle="Cập nhật mật khẩu định kỳ để tăng cường bảo mật cho tài khoản của bạn."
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

          <Card
            padding="none"
            className="gap-5 rounded-card border border-border bg-surface p-7"
            style={shadowStyle.card}
          >
            <View className="flex-row items-start gap-3 rounded-input border border-info-soft bg-info-soft px-4 py-3">
              <View className="mt-0.5 shrink-0">
                <Icon as={Info} size={20} color="info" />
              </View>
              <Text variant="caption" className="flex-1 leading-[20px] text-info-strong">
                Sau khi đổi mật khẩu thành công, phiên hiện tại sẽ kết thúc và bạn sẽ đăng nhập lại
                bằng mật khẩu mới.
              </Text>
            </View>

            <View className="gap-4">
              <FormField
                control={control}
                name="current_password"
                render={(field) => (
                  <PasswordField
                    label="Mật khẩu hiện tại"
                    leftIcon={Lock}
                    autoFocus
                    autoComplete="current-password"
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => newPasswordRef.current?.focus()}
                    {...field}
                  />
                )}
              />

              <FormField
                control={control}
                name="new_password"
                render={(field) => (
                  <PasswordField
                    ref={newPasswordRef}
                    label="Mật khẩu mới"
                    leftIcon={Lock}
                    placeholder="Tối thiểu 6 ký tự"
                    autoComplete="new-password"
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                    {...field}
                  />
                )}
              />

              <FormField
                control={control}
                name="confirm_password"
                render={(field) => (
                  <PasswordField
                    ref={confirmPasswordRef}
                    label="Nhập lại mật khẩu mới"
                    leftIcon={Lock}
                    autoComplete="new-password"
                    returnKeyType="go"
                    onSubmitEditing={onSubmit}
                    {...field}
                  />
                )}
              />
            </View>

            <Divider />

            <View className="flex-row items-center justify-end gap-3">
              <Button
                title="Hủy"
                variant="outline"
                onPress={onBack}
                disabled={isPending}
              />
              <Button
                title="Cập nhật mật khẩu"
                loading={isPending}
                onPress={onSubmit}
              />
            </View>
          </Card>
        </View>
      </ScrollView>

      {confirmDialog}
    </View>
  );
}
