import * as ImagePicker from 'expo-image-picker';
import { Images, Trash2 } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import type { UploadFile } from '@/core/api';
import { IMAGE_UPLOAD } from '@/shared/constants';
import { Button, IconTile, Text, WebModal, toast } from '@/shared/ui';
import { formatFileSize } from '@/shared/utils';

export type AvatarPickerWebModalProps = {
  visible: boolean;
  hasAvatar: boolean;
  loading?: boolean;
  onClose: () => void;
  onSelect: (file: UploadFile | null) => void;
};

/** Modal Desktop Web chọn hoặc xóa ảnh đại diện (tỉ lệ vuông 1:1). */
export function AvatarPickerWebModal({
  visible,
  hasAvatar,
  loading = false,
  onClose,
  onSelect,
}: AvatarPickerWebModalProps) {
  const pickFromLibrary = async () => {
    if (loading) return;
    onClose();
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        toast.error('Chưa được cấp quyền truy cập ảnh.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (result.canceled || !result.assets.length) return;

      const asset = result.assets[0];
      if (asset.mimeType && !IMAGE_UPLOAD.mimeTypes.includes(asset.mimeType)) {
        toast.warning('Chỉ nhận ảnh định dạng JPG, PNG hoặc WEBP.');
        return;
      }
      if (asset.fileSize !== undefined && asset.fileSize > IMAGE_UPLOAD.maxFileSize) {
        toast.warning(`Ảnh đại diện tối đa ${formatFileSize(IMAGE_UPLOAD.maxFileSize)}.`);
        return;
      }
      onSelect({
        uri: asset.uri,
        name: asset.fileName ?? `avatar_${Date.now()}.jpg`,
        mimeType: asset.mimeType ?? 'image/jpeg',
      });
    } catch {
      toast.error('Không mở được ảnh. Vui lòng thử lại hoặc kiểm tra quyền.');
    }
  };

  return (
    <WebModal
      visible={visible}
      onClose={onClose}
      title="Cập nhật ảnh đại diện"
      subtitle={`Hỗ trợ ảnh JPG, PNG hoặc WEBP (tối đa ${formatFileSize(IMAGE_UPLOAD.maxFileSize)}).`}
      size="sm"
      closeOnEsc={!loading}
      closeOnBackdrop={!loading}
      footer={
        <Button title="Đóng" size="sm" variant="ghost" disabled={loading} onPress={onClose} />
      }
    >
      <View className="gap-3">
        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={() => void pickFromLibrary()}
          className="flex-row items-center gap-3.5 rounded-card border border-border bg-surface p-3.5 hover:border-primary/50 hover:bg-primary-soft/25 active:opacity-80"
        >
          <IconTile icon={Images} tone="indigo" />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="label" className="text-sm">
              Chọn ảnh từ máy tính
            </Text>
            <Text variant="caption" tone="muted">
              Tải lên ảnh chân dung hoặc biểu trưng mới
            </Text>
          </View>
        </Pressable>

        {hasAvatar ? (
          <Pressable
            accessibilityRole="button"
            disabled={loading}
            onPress={() => {
              onClose();
              onSelect(null);
            }}
            className="flex-row items-center gap-3.5 rounded-card border border-border bg-surface p-3.5 hover:border-danger/40 hover:bg-danger-soft/30 active:opacity-80"
          >
            <IconTile icon={Trash2} tone="rose" />
            <View className="min-w-0 flex-1 gap-0.5">
              <Text variant="label" className="text-sm text-danger-strong">
                Xóa ảnh đại diện
              </Text>
              <Text variant="caption" tone="muted">
                Quay về hiển thị chữ cái đầu theo tên
              </Text>
            </View>
          </Pressable>
        ) : null}
      </View>
    </WebModal>
  );
}
