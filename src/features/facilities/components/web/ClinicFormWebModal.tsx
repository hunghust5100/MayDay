import { Building2, Save, Trash2 } from 'lucide-react-native';
import { View } from 'react-native';

import { TextField } from '@/shared/form';
import { Button, ConfirmDialog, Icon, Text, WebModal } from '@/shared/ui';

import type { Branch, Clinic } from '../../types';

export type ClinicFormWebModalProps = {
  visible: boolean;
  branch: Branch | null;
  clinic: Clinic | null;
  name: string;
  error: string;
  isNew: boolean;
  busy: boolean;
  savePending: boolean;
  removePending: boolean;
  confirmDelete: boolean;
  onChangeName: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
};

/** Modal Desktop Web thêm/sửa/xóa phòng khám trực thuộc chi nhánh. */
export function ClinicFormWebModal({
  visible,
  branch,
  clinic,
  name,
  error,
  isNew,
  busy,
  savePending,
  removePending,
  confirmDelete,
  onChangeName,
  onClose,
  onSubmit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: ClinicFormWebModalProps) {
  return (
    <>
      <WebModal
        visible={visible}
        onClose={onClose}
        title={isNew ? 'Thêm phòng khám' : 'Chỉnh sửa phòng khám'}
        subtitle={
          isNew
            ? 'Tạo phòng khám mới trực thuộc chi nhánh đã chọn.'
            : `Cập nhật thông tin phòng khám ${clinic?.name ?? ''}.`
        }
        size="sm"
        closeOnEsc={!busy}
        closeOnBackdrop={!busy}
        footer={
          <View className="w-full flex-row items-center justify-between gap-2">
            <View>
              {!isNew ? (
                <Button
                  title="Xóa"
                  size="sm"
                  variant="danger-soft"
                  leftIcon={Trash2}
                  disabled={busy}
                  onPress={onRequestDelete}
                />
              ) : null}
            </View>
            <View className="flex-row items-center gap-2">
              <Button
                title="Hủy"
                size="sm"
                variant="ghost"
                disabled={busy}
                onPress={onClose}
              />
              <Button
                title={isNew ? 'Thêm phòng' : 'Lưu thay đổi'}
                size="sm"
                leftIcon={Save}
                loading={savePending}
                disabled={busy}
                onPress={onSubmit}
              />
            </View>
          </View>
        }
      >
        <View className="gap-4">
          <View className="flex-row items-center gap-3 rounded-input border border-border bg-bg px-3.5 py-3">
            <View className="h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
              <Icon as={Building2} size={18} color="primary-strong" />
            </View>
            <View className="min-w-0 flex-1">
              <Text variant="tiny" tone="muted">
                Chi nhánh trực thuộc
              </Text>
              <Text weight="semibold" numberOfLines={1}>
                {branch?.name ?? ''}
              </Text>
            </View>
          </View>

          <TextField
            label="Tên phòng khám"
            required
            placeholder="VD: Phòng khám Nội tổng quát"
            value={name}
            onChange={onChangeName}
            error={error || undefined}
            returnKeyType="done"
            onSubmitEditing={onSubmit}
          />
        </View>
      </WebModal>

      <ConfirmDialog
        visible={confirmDelete}
        title="Xóa phòng khám?"
        description="Thao tác này không thể hoàn tác nếu phòng khám vẫn còn dữ liệu liên kết."
        confirmLabel="Xóa"
        destructive
        loading={removePending}
        onCancel={onCancelDelete}
        onConfirm={onConfirmDelete}
      />
    </>
  );
}
