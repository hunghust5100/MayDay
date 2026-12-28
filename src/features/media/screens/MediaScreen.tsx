import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Eye, Plus, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';

import { canUploadMedia, isPatientUser, useSession } from '@/core/auth';
import { RecordSelector } from '@/features/medical-records';
import { SearchBar, TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  BottomSheet,
  Button,
  Chip,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ImageViewer,
  Screen,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { formatDateTime, removeDiacritics } from '@/shared/utils';

import { MediaUploadPanel } from '../components/MediaUploadPanel';
import { DoctorMediaWebView } from '../components/web/DoctorMediaWebView';
import { useDeleteMedia, useMedia } from '../hooks/useMedia';

export function MediaScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const {
    userId: target,
    recordId,
    recordStatus,
  } = useLocalSearchParams<{
    userId?: string;
    recordId?: string;
    recordStatus?: string;
  }>();
  const { user } = useSession();
  const userId = target && /^[1-9]\d*$/.test(target) ? Number(target) : user?.user_id;
  const recordNumber = recordId && /^[1-9]\d*$/.test(recordId) ? Number(recordId) : 0;
  const [selectedRecordId, setSelectedRecordId] = useState<number | null>(recordNumber || null);
  const activeRecordId = recordNumber || selectedRecordId;
  const allowed = user && (userId === user.user_id || !isPatientUser(user));
  const library = useMedia(
    allowed && activeRecordId ? userId : undefined,
    activeRecordId ?? undefined,
  );
  const remove = useDeleteMedia();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const canUpload =
    Boolean(user && userId === user.user_id && canUploadMedia(user.role_id, user.role_name)) &&
    (!recordNumber || (recordStatus !== 'completed' && recordStatus !== 'cancelled'));
  const [selected, setSelected] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ images: string[]; index: number } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const allItems = useMemo(() => library.data ?? [], [library.data]);
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          allItems
            .map((a) => a.category?.trim())
            .filter((v): v is string => Boolean(v)),
        ),
      ),
    [allItems],
  );

  const term = removeDiacritics(search.trim());
  const items = useMemo(
    () =>
      allItems.filter((a) => {
        if (categoryFilter && (a.category?.trim() ?? '') !== categoryFilter) return false;
        if (!term) return true;
        return [a.file_name, a.description, a.category].some(
          (value) => value && removeDiacritics(value).includes(term),
        );
      }),
    [allItems, categoryFilter, term],
  );

  const current = allItems.find((item) => item.id === selected);
  const isOwner = Boolean(
    current && (current.user_id == null ? userId === user?.user_id : current.user_id === user?.user_id),
  );

  if (isDesktopWeb && user && !isPatientUser(user)) {
    return (
      <DoctorMediaWebView
        recordId={selectedRecordId}
        lockedRecordId={recordNumber}
        recordStatus={recordStatus}
        onSelectRecord={setSelectedRecordId}
        onNavigateHome={() => router.navigate('/doctor')}
      />
    );
  }

  return (
    <Screen
      scroll={false}
      header={
        <AppHeader
          title="Kho ảnh"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          right={
            canUpload && activeRecordId ? (
              <Button
                title="Tải ảnh"
                size="sm"
                leftIcon={Plus}
                disabled={uploading}
                onPress={() => setUploadOpen(true)}
              />
            ) : undefined
          }
        />
      }
    >
      {!allowed ? (
        <EmptyState title="Không có quyền xem kho ảnh này" />
      ) : (
        <FlatList
          className="flex-1"
          data={items}
          numColumns={2}
          keyExtractor={(item) => item.id}
          initialNumToRender={12}
          windowSize={5}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 28 }}
          columnWrapperStyle={{ gap: 12 }}
          refreshing={library.isRefetching}
          onRefresh={() => {
            void library.refetch();
          }}
          ListHeaderComponent={
            <View className="gap-3 pb-3">
              {!recordNumber ? (
                <RecordSelector
                  value={selectedRecordId}
                  onChange={setSelectedRecordId}
                  label="Bệnh án đính kèm"
                  preferActive
                />
              ) : null}
              <SearchBar value={search} onChange={setSearch} placeholder="Tìm tên, mô tả, phân loại" />
              {categories.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="flex-row items-center gap-2"
                >
                  <Chip
                    label={`Tất cả (${allItems.length})`}
                    selected={!categoryFilter}
                    onPress={() => setCategoryFilter('')}
                  />
                  {categories.map((cat) => (
                    <Chip
                      key={cat}
                      label={cat}
                      selected={categoryFilter === cat}
                      onPress={() => setCategoryFilter(categoryFilter === cat ? '' : cat)}
                    />
                  ))}
                </ScrollView>
              ) : null}
              <Text variant="caption" weight="semibold" tone="muted">
                {items.length} ảnh{search.trim() || categoryFilter ? ' phù hợp' : ' trong kho'}
              </Text>
            </View>
          }
          ListEmptyComponent={
            library.isLoading ? (
              <Spinner />
            ) : library.isError ? (
              <ErrorState description={library.error.message} onRetry={() => void library.refetch()} />
            ) : (
              <EmptyState
                title={search.trim() || categoryFilter ? 'Không tìm thấy ảnh' : 'Kho ảnh còn trống'}
                actionLabel={
                  canUpload && activeRecordId && !search.trim() && !categoryFilter
                    ? 'Tải ảnh đầu tiên'
                    : undefined
                }
                onAction={
                  canUpload && activeRecordId && !search.trim() && !categoryFilter
                    ? () => setUploadOpen(true)
                    : undefined
                }
              />
            )
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Chi tiết ảnh ${item.file_name || item.id}`}
              onPress={() => setSelected(item.id)}
              style={{ flex: 1, maxWidth: '50%', marginBottom: 12 }}
              className="overflow-hidden rounded-card border border-border bg-surface"
            >
              <Image
                source={{ uri: item.file_url }}
                style={{ width: '100%', aspectRatio: 1 }}
                contentFit="cover"
                recyclingKey={item.id}
              />
              <View className="gap-0.5 p-2.5">
                <Text variant="caption" weight="semibold" numberOfLines={1}>
                  {item.file_name || `Ảnh ${item.id}`}
                </Text>
                <Text variant="tiny" tone="muted" numberOfLines={1}>
                  {item.category || 'Chưa phân loại'}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}

      {/* BottomSheet tải ảnh mới */}
      <BottomSheet
        visible={uploadOpen}
        title="Tải ảnh mới"
        onClose={() => {
          if (!uploading) setUploadOpen(false);
        }}
      >
        <ScrollView
          className="shrink"
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-3 pb-4"
        >
          <TextField
            label="Phân loại (tùy chọn)"
            placeholder="VD: tổn thương, phiếu khám, kết quả XN"
            value={category}
            onChange={setCategory}
          />
          <TextField
            label="Mô tả (tùy chọn)"
            multiline
            placeholder="Ghi chú thêm về ảnh..."
            value={description}
            onChange={setDescription}
          />
          <MediaUploadPanel
            onBusyChange={setUploading}
            context={{
              category: category.trim() || undefined,
              description: description.trim() || undefined,
              medical_record_id: activeRecordId || undefined,
            }}
          />
        </ScrollView>
      </BottomSheet>

      {/* BottomSheet chi tiết ảnh */}
      <BottomSheet
        visible={Boolean(current) && confirm === null && viewer === null}
        title="Chi tiết ảnh"
        onClose={() => setSelected(null)}
        footer={
          current ? (
            <View className="flex-row items-stretch gap-2">
              {isOwner ? (
                <Button
                  title="Xóa ảnh"
                  size="sm"
                  variant="danger-soft"
                  leftIcon={Trash2}
                  className="min-w-0 flex-1 self-stretch"
                  onPress={() => {
                    const idToDelete = current.id;
                    setSelected(null);
                    setConfirm(idToDelete);
                  }}
                />
              ) : null}
              <Button
                title="Xem đầy đủ"
                size="sm"
                leftIcon={Eye}
                className="min-w-0 flex-1 self-stretch"
                onPress={() =>
                  setViewer({
                    images: items.map((item) => item.file_url),
                    index: Math.max(
                      0,
                      items.findIndex((item) => item.id === current.id),
                    ),
                  })
                }
              />
            </View>
          ) : undefined
        }
      >
        {current ? (
          <ScrollView className="shrink" contentContainerClassName="gap-2.5 pb-3">
            <Image
              source={{ uri: current.file_url }}
              style={{ width: '100%', height: 220, borderRadius: 12 }}
              contentFit="cover"
            />
            <Text weight="semibold">{current.file_name || `Ảnh ${current.id}`}</Text>
            {current.description ? <Text variant="caption">{current.description}</Text> : null}
            <Text variant="caption" tone="muted">
              {current.category || 'Chưa phân loại'} · {formatDateTime(current.created_at)}
            </Text>
          </ScrollView>
        ) : null}
      </BottomSheet>

      <ImageViewer
        visible={viewer !== null}
        images={viewer?.images ?? []}
        initialIndex={viewer?.index ?? 0}
        onClose={() => setViewer(null)}
      />

      <ConfirmDialog
        visible={confirm !== null}
        title="Xóa tệp ảnh gốc?"
        description="Xóa ảnh gốc và các liên kết. Ảnh trong bệnh án đã đóng được giữ lại."
        destructive
        loading={remove.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          remove.mutate(confirm, {
            onSuccess: () => {
              setConfirm(null);
              setSelected(null);
              toast.success('Đã xóa ảnh khỏi kho.');
            },
          });
        }}
      />
    </Screen>
  );
}
