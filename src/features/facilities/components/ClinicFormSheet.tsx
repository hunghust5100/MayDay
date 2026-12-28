import { AlertCircle, Building2, Save, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { BottomSheet, Button, ConfirmDialog, Icon, Text, toast } from '@/shared/ui';

import { useFacilityMutation } from '../hooks/useFacilityManagement';
import type { Branch, Clinic } from '../types';
import { ClinicFormWebModal } from './web/ClinicFormWebModal';

export type ClinicFormSheetProps = {
  visible: boolean;
  branch: Branch | null;
  clinic: Clinic | null;
  onClose: () => void;
};

/** BottomSheet thêm, sửa, xóa phòng khám trực tiếp trên màn hình Cơ sở vật chất. */
export function ClinicFormSheet({ visible, branch, clinic, onClose }: ClinicFormSheetProps) {
  const { isDesktopWeb } = useLayoutMode();
  const { save, remove } = useFacilityMutation('clinics', clinic?.id);
  const [draftName, setDraftName] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const isNew = !clinic;
  const busy = save.isPending || remove.isPending;
  const initialName = clinic?.name ?? '';
  const name = draftName !== undefined ? draftName : initialName;
  const isDirty = draftName !== undefined && draftName !== initialName;

  const resetAndClose = () => {
    setDraftName(undefined);
    setError('');
    setSubmitError(null);
    setConfirmDelete(false);
    setConfirmDiscard(false);
    onClose();
  };

  const handleClose = () => {
    if (busy) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    resetAndClose();
  };

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Vui lòng nhập tên phòng khám');
      return;
    }
    if (!branch) return;
    setError('');
    setSubmitError(null);
    save.mutate(
      { name: trimmed, branch_id: clinic?.branch_id ?? branch.id },
      {
        onSuccess: () => {
          toast.success(isNew ? 'Đã thêm phòng khám.' : 'Đã cập nhật phòng khám.');
          resetAndClose();
        },
        onError: (e) => {
          const msg = getErrorMessage(e);
          setSubmitError(msg);
          if (isDesktopWeb) toast.error(msg);
        },
      },
    );
  };

  const handleDelete = () => {
    setSubmitError(null);
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success('Đã xóa phòng khám.');
        resetAndClose();
      },
      onError: (e) => {
        setConfirmDelete(false);
        const msg = getErrorMessage(e);
        setSubmitError(msg);
        if (isDesktopWeb) toast.error(msg);
      },
    });
  };

  if (isDesktopWeb) {
    return (
      <ClinicFormWebModal
        visible={visible}
        branch={branch}
        clinic={clinic}
        name={name}
        error={error}
        isNew={isNew}
        busy={busy}
        savePending={save.isPending}
        removePending={remove.isPending}
        confirmDelete={confirmDelete}
        onChangeName={(v) => {
          setDraftName(v);
          setError('');
        }}
        onClose={handleClose}
        onSubmit={submit}
        onRequestDelete={() => setConfirmDelete(true)}
        onCancelDelete={() => setConfirmDelete(false)}
        onConfirmDelete={handleDelete}
      />
    );
  }

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={handleClose}
        title={isNew ? 'Thêm phòng khám' : 'Sửa phòng khám'}
        footer={
          isNew ? (
            <View className="flex-row items-stretch gap-2">
              <Button
                title="Hủy"
                size="sm"
                variant="ghost"
                className="min-w-0 flex-1 self-stretch"
                disabled={busy}
                onPress={handleClose}
              />
              <Button
                title="Thêm phòng"
                size="sm"
                leftIcon={Save}
                className="min-w-0 flex-1 self-stretch"
                loading={save.isPending}
                disabled={busy}
                onPress={submit}
              />
            </View>
          ) : (
            <View className="flex-row items-stretch gap-2">
              <Button
                title="Xóa"
                size="sm"
                variant="danger-soft"
                leftIcon={Trash2}
                className="min-w-0 flex-1 self-stretch"
                disabled={busy}
                onPress={() => setConfirmDelete(true)}
              />
              <Button
                title="Lưu thay đổi"
                size="sm"
                leftIcon={Save}
                className="min-w-0 flex-1 self-stretch"
                loading={save.isPending}
                disabled={busy}
                onPress={submit}
              />
            </View>
          )
        }>
        <ScrollView className="min-h-0" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View className="gap-4 pb-2">
            {submitError && (
              <View className="flex-row items-start gap-2 rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
                <Icon as={AlertCircle} size={16} color="danger" />
                <Text variant="caption" tone="danger" className="flex-1">
                  {submitError}
                </Text>
              </View>
            )}
            <View className="flex-row items-center gap-2.5 rounded-xl bg-surface-2 px-3.5 py-2.5">
              <Icon as={Building2} size={18} color="primary" />
              <View className="min-w-0 flex-1">
                <Text variant="caption" tone="muted">
                  Chi nhánh
                </Text>
                <Text weight="semibold">{branch?.name ?? ''}</Text>
              </View>
            </View>

            <TextField
              label="Tên phòng khám"
              required
              placeholder="VD: Phòng khám Nội tổng quát"
              value={name}
              onChange={(v) => {
                setDraftName(v);
                setError('');
                setSubmitError(null);
              }}
              error={error || undefined}
            />
          </View>
        </ScrollView>
      </BottomSheet>

      <ConfirmDialog
        visible={confirmDelete}
        title="Xóa phòng khám?"
        description="Thao tác này không thể hoàn tác nếu phòng khám vẫn còn dữ liệu liên kết."
        confirmLabel="Xóa"
        destructive
        loading={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        visible={confirmDiscard}
        title="Chưa lưu thay đổi?"
        description="Tên phòng khám bạn đang nhập sẽ bị mất nếu đóng lúc này."
        confirmLabel="Đóng không lưu"
        cancelLabel="Tiếp tục nhập"
        destructive
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={resetAndClose}
      />
    </>
  );
}
