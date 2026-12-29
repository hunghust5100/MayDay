import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { isPatientUser, useSession } from '@/core/auth';
import { SearchBar } from '@/shared/form';
import type { ImageSelection } from '@/shared/types/clinical-form';
import {
  BottomSheet,
  Button,
  EmptyState,
  ErrorState,
  ImageThumbnailGrid,
  ImageViewer,
  Spinner,
  Text,
} from '@/shared/ui';
import { removeDiacritics } from '@/shared/utils';

import { useMedia } from '../hooks/useMedia';
import type { UploadContext } from '../types';
import { MediaUploadPanel } from './MediaUploadPanel';

export function AttachmentPicker({
  value = [],
  onChange,
  label = 'Ảnh đính kèm',
  disabled = false,
  context,
  max = 10,
}: {
  value?: ImageSelection[];
  onChange: (value: ImageSelection[]) => void;
  label?: string;
  disabled?: boolean;
  context?: UploadContext;
  max?: number;
}) {
  const safeValue = useMemo(() => (Array.isArray(value) ? value : []), [value]);
  const { user } = useSession();
  const isPatient = isPatientUser(user);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const library = useMedia(
    open && !disabled && !isPatient ? user?.user_id : undefined,
    context?.medical_record_id,
  );
  const [viewer, setViewer] = useState<number | null>(null);
  const latest = useRef(safeValue);
  useEffect(() => {
    latest.current = safeValue;
  }, [safeValue]);
  const add = (image: ImageSelection) => {
    const next = [...latest.current.filter((v) => v.attachment_id !== image.attachment_id), image].slice(
      0,
      max,
    );
    latest.current = next;
    onChange(next);
  };
  const remaining = Math.max(0, max - safeValue.length);
  const term = removeDiacritics(search.trim());
  const items = (library.data ?? []).filter(
    (a) =>
      a.file_type?.startsWith('image/') &&
      !safeValue.some((image) => image.attachment_id === a.id) &&
      (!term ||
        removeDiacritics([a.file_name, a.category, a.description].filter(Boolean).join(' ')).includes(
          term,
        )) &&
      (!context?.medical_record_id ||
        a.medical_record_id == null ||
        a.medical_record_id === context.medical_record_id),
  );

  const uploadBlock = (
    <MediaUploadPanel
      context={context}
      max={remaining}
      onBusyChange={setUploading}
      onUploaded={(a) => {
        if (latest.current.length < max)
          add({ attachment_id: a.id, file_url: a.file_url, file_name: a.file_name });
      }}
    />
  );

  const doneButton = (
    <Button
      title={`Xong (${safeValue.length}/${max})`}
      disabled={uploading}
      fullWidth
      onPress={() => setOpen(false)}
    />
  );

  return (
    <View className="gap-2">
      <Text weight="semibold">{label}</Text>
      {!!safeValue.length && (
        <ImageThumbnailGrid
          images={safeValue.map((a) => ({ uri: a.file_url, key: a.attachment_id }))}
          onPress={setViewer}
          onRemove={
            disabled ? undefined : (index) => onChange(safeValue.filter((_, i) => i !== index))
          }
        />
      )}
      {!safeValue.length && disabled && <Text tone="muted">Chưa có ảnh.</Text>}
      {!disabled && (
        <Button
          title={
            safeValue.length
              ? `Chọn ảnh (${safeValue.length}/${max})`
              : isPatient
                ? 'Chụp hoặc chọn ảnh'
                : 'Chọn hoặc tải ảnh'
          }
          variant="soft"
          disabled={safeValue.length >= max}
          onPress={() => {
            setSearch('');
            setOpen(true);
          }}
        />
      )}
      <ImageViewer
        visible={viewer !== null}
        images={safeValue.map((a) => a.file_url)}
        initialIndex={viewer ?? 0}
        onClose={() => setViewer(null)}
      />
      <BottomSheet
        visible={open}
        title={label}
        onClose={() => {
          if (!uploading) setOpen(false);
        }}
        footer={doneButton}
      >
        {isPatient ? (
          <View className="gap-4 pb-2">{uploadBlock}</View>
        ) : (
          <View className="gap-4 pb-2">
            {uploadBlock}
            <Text variant="h3">Ảnh trong kho · còn chọn {remaining}</Text>
            {!!library.data?.length && (
              <SearchBar value={search} onChange={setSearch} placeholder="Tìm ảnh trong kho" />
            )}
            {library.isLoading ? (
              <Spinner />
            ) : library.isError ? (
              <ErrorState onRetry={() => library.refetch()} />
            ) : items.length === 0 ? (
              <EmptyState title={term ? 'Không tìm thấy ảnh phù hợp' : 'Chưa có ảnh khác để chọn'} />
            ) : (
              <View className="gap-2">
                <View className="flex-row flex-wrap gap-2">
                  {items.slice(0, 36).map((item) => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="imagebutton"
                      accessibilityLabel={item.file_name || `Ảnh ${item.id}`}
                      disabled={!remaining || uploading}
                      onPress={() => {
                        add({
                          attachment_id: item.id,
                          file_url: item.file_url,
                          file_name: item.file_name,
                        });
                        if (remaining === 1) setOpen(false);
                      }}
                      style={{ width: '31%', aspectRatio: 1 }}
                      className="overflow-hidden rounded-xl bg-surface-2 active:opacity-75"
                    >
                      <Image
                        source={{ uri: item.file_url }}
                        style={{ flex: 1 }}
                        contentFit="cover"
                        recyclingKey={item.id}
                      />
                    </Pressable>
                  ))}
                </View>
                <Text variant="caption" tone="muted">
                  Chạm ảnh để chọn. Việc gỡ lựa chọn không xóa tệp gốc.
                </Text>
              </View>
            )}
          </View>
        )}
      </BottomSheet>
    </View>
  );
}
