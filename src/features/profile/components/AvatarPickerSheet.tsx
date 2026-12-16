import * as ImagePicker from 'expo-image-picker';
import { Camera, Images, Trash2 } from 'lucide-react-native';
import { Platform, View } from 'react-native';

import type { UploadFile } from '@/core/api';
import { IMAGE_UPLOAD } from '@/shared/constants';
import { BottomSheet, IconTile, ListItem, toast } from '@/shared/ui';
import { formatFileSize } from '@/shared/utils';

type AvatarPickerSheetProps = {
  visible: boolean;
  hasAvatar: boolean;
  loading?: boolean;
  onClose: () => void;
  onSelect: (file: UploadFile | null) => void;
};

/** Chọn, chụp hoặc xóa ảnh đại diện (cắt vuông 1:1). */
export function AvatarPickerSheet({
  visible,
  hasAvatar,
  loading = false,
  onClose,
  onSelect,
}: AvatarPickerSheetProps) {
  const pick = async (source: 'camera' | 'library') => {
    if (loading) return;
    onClose();
    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        toast.error(
          source === 'camera' ? 'Chưa được cấp quyền dùng camera.' : 'Chưa được cấp quyền truy cập ảnh.',
        );
        return;
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      };
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);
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
    <BottomSheet visible={visible} onClose={onClose} title="Ảnh đại diện">
      <View className="pb-2">
        {Platform.OS !== 'web' && (
          <ListItem
            title="Chụp ảnh mới"
            description="Dùng camera để chụp ảnh đại diện"
            leading={<IconTile icon={Camera} tone="teal" />}
            disabled={loading}
            onPress={() => {
              void pick('camera');
            }}
          />
        )}
        <ListItem
          title="Chọn từ thư viện"
          description="Chọn ảnh sẵn có trên thiết bị"
          leading={<IconTile icon={Images} tone="indigo" />}
          disabled={loading}
          onPress={() => {
            void pick('library');
          }}
        />
        {hasAvatar && (
          <ListItem
            title="Xóa ảnh đại diện"
            description="Quay về hiển thị chữ cái đầu theo tên"
            leading={<IconTile icon={Trash2} tone="rose" />}
            disabled={loading}
            onPress={() => {
              onClose();
              onSelect(null);
            }}
          />
        )}
      </View>
    </BottomSheet>
  );
}
