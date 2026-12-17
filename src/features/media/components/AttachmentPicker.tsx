import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';

import { isPatientUser, useSession } from '@/core/auth';
import { SearchBar } from '@/shared/form';
import { removeDiacritics } from '@/shared/utils';
import {
  Button,
  ContentModal,
  EmptyState,
  ErrorState,
  ImageThumbnailGrid,
  ImageViewer,
  Spinner,
  Text,
} from '@/shared/ui';
import type { ImageSelection } from '@/shared/types/clinical-form';

import { useMedia } from '../hooks/useMedia';
import type { UploadContext } from '../types';
import { MediaUploadPanel } from './MediaUploadPanel';

export function AttachmentPicker({
  value,
  onChange,
  label = 'Ảnh đính kèm',
  disabled = false,
  context,
  max = 10,
}: {
  value: ImageSelection[];
  onChange: (value: ImageSelection[]) => void;
  label?: string;
  disabled?: boolean;
  context?: UploadContext;
  max?: number;
}) {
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
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const add = (image: ImageSelection) => {
    const next = [...latest.current.filter((v) => v.attachment_id !== image.attachment_id), image].slice(
      0,
      max,
    );
    latest.current = next;
    onChange(next);
  };
  const remaining = Math.max(0, max - value.length);
  const term = removeDiacritics(search.trim());
  const items = (library.data ?? []).filter(
    (a) =>
      a.file_type?.startsWith('image/') &&
      !value.some((image) => image.attachment_id === a.id) &&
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
      title={`Xong (${value.length}/${max})`}
      disabled={uploading}
      fullWidth
      onPress={() => setOpen(false)}
    />
  );

  return (
    <View className="gap-2">
      <Text weight="semibold">{label}</Text>
      {!!value.length && (
        <ImageThumbnailGrid
          images={value.map((a) => ({ uri: a.file_url, key: a.attachment_id }))}
          onPress={setViewer}
          onRemove={disabled ? undefined : (index) => onChange(value.filter((_, i) => i !== index))}
        />
      )}
      {!value.length && disabled && <Text tone="muted">Chưa có ảnh.</Text>}
      {!disabled && (
        <Button
          title={value.length ? `Chọn ảnh (${value.length}/${max})` : isPatient ? 'Chụp hoặc chọn ảnh' : 'Chọn hoặc tải ảnh'}
          variant="soft"
          disabled={value.length >= max}
          onPress={() => {
            setSearch('');
            setOpen(true);
          }}
        />
      )}
      <ImageViewer
        visible={viewer !== null}
        images={value.map((a) => a.file_url)}
        initialIndex={viewer ?? 0}
        onClose={() => setViewer(null)}
      />
      <ContentModal
        visible={open}
        title={label}
        onClose={() => {
          if (!uploading) setOpen(false);
        }}
      >
        {isPatient ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 16, paddingBottom: 16 }}
          >
            {uploadBlock}
            {doneButton}
          </ScrollView>
        ) : (
          <FlatList
            data={items}
            numColumns={3}
            keyExtractor={(item) => item.id}
            initialNumToRender={12}
            windowSize={5}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
            columnWrapperStyle={{ gap: 8 }}
            ListHeaderComponent={
              <View className="gap-4 pb-2">
                {uploadBlock}
                <Text variant="h3">Ảnh trong kho · còn chọn {remaining}</Text>
                {!!library.data?.length && (
                  <SearchBar value={search} onChange={setSearch} placeholder="Tìm ảnh trong kho" />
                )}
              </View>
            }
            ListEmptyComponent={
              library.isLoading ? (
                <Spinner />
              ) : library.isError ? (
                <ErrorState onRetry={() => library.refetch()} />
              ) : (
                <EmptyState title={term ? 'Không tìm thấy ảnh phù hợp' : 'Chưa có ảnh khác để chọn'} />
              )
            }
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="imagebutton"
                accessibilityLabel={item.file_name || `Ảnh ${item.id}`}
                disabled={!remaining || uploading}
                onPress={() => {
                  add({ attachment_id: item.id, file_url: item.file_url, file_name: item.file_name });
                  if (remaining === 1) setOpen(false);
                }}
                style={{ flex: 1, maxWidth: '32%', aspectRatio: 1 }}
                className="overflow-hidden rounded-xl bg-surface-2 active:opacity-75"
              >
                <Image
                  source={{ uri: item.file_url }}
                  style={{ flex: 1 }}
                  contentFit="cover"
                  recyclingKey={item.id}
                />
              </Pressable>
            )}
            ListFooterComponent={
              <View className="gap-3 pt-2">
                {items.length > 0 && (
                  <Text tone="muted">Chạm ảnh để chọn. Việc gỡ lựa chọn không xóa tệp gốc.</Text>
                )}
                {doneButton}
              </View>
            }
          />
        )}
      </ContentModal>
    </View>
  );
}
