import { Image } from 'expo-image';
import { Eye, Images, Trash2, Upload } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { canUploadMedia, useSession } from '@/core/auth';
import { MediaUploadPanel, useDeleteMedia, useMedia, type MediaAttachment } from '@/features/media';
import { TextField } from '@/shared/form';
import { colors } from '@/shared/theme';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  ImageViewer,
  Spinner,
  Text,
  WebFilterBar,
  WebFilterPill,
  WebModal,
  toast,
} from '@/shared/ui';
import { formatDateTime, removeDiacritics } from '@/shared/utils';

import { CollapsibleSectionCard } from './ClinicalWebPrimitives';

export type ConsultationTabMediaProps = {
  recordId: number;
  recordStatus?: string;
  title?: string;
};

/**
 * Kho ảnh & tài liệu bệnh án trên Desktop Web (dùng chung trong Tab D Consultation & màn Kho ảnh độc lập):
 * - Lọc phân loại sinh động từ dữ liệu ảnh thực tế (không hardcode).
 * - Lưới 4 cột, WebModal tải ảnh mới, ImageViewer lightbox, xóa tệp có ConfirmDialog.
 */
export function ConsultationTabMedia({
  recordId,
  recordStatus,
  title = 'Ảnh & tài liệu đính kèm',
}: ConsultationTabMediaProps) {
  const { user } = useSession();
  const userId = user?.user_id;
  const library = useMedia(userId, recordId);
  const remove = useDeleteMedia();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<MediaAttachment | null>(null);
  const [viewer, setViewer] = useState<{ images: string[]; index: number } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const canUpload =
    Boolean(user && canUploadMedia(user.role_id, user.role_name)) &&
    recordStatus !== 'completed' &&
    recordStatus !== 'cancelled';

  const allItems = useMemo(() => library.data ?? [], [library.data]);
  const categories = useMemo(
    () =>
      Array.from(
        new Set(allItems.map((a) => a.category?.trim()).filter((v): v is string => Boolean(v))),
      ),
    [allItems],
  );

  const items = useMemo(() => {
    const term = removeDiacritics(search.trim());
    return allItems.filter((a) => {
      if (categoryFilter && (a.category?.trim() ?? '') !== categoryFilter) return false;
      if (!term) return true;
      return [a.file_name, a.description, a.category].some(
        (v) => v && removeDiacritics(v).includes(term),
      );
    });
  }, [allItems, categoryFilter, search]);

  const hasFilters = Boolean(search.trim()) || Boolean(categoryFilter);
  const isOwner = (item: MediaAttachment) =>
    item.user_id == null ? true : item.user_id === user?.user_id;

  return (
    <View className="gap-4">
      <CollapsibleSectionCard
        title={title}
        filled={allItems.length > 0 ? allItems.length : undefined}
        total={allItems.length > 0 ? allItems.length : undefined}
        right={
          canUpload ? (
            <Button
              title="Tải ảnh mới"
              size="sm"
              leftIcon={Upload}
              onPress={() => setUploadOpen(true)}
            />
          ) : undefined
        }
      >
        <WebFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Tìm tên tệp, mô tả, phân loại…"
          showReset={hasFilters}
          onReset={() => {
            setSearch('');
            setCategoryFilter('');
          }}
        >
          <WebFilterPill
            label="Tất cả"
            active={categoryFilter === ''}
            onPress={() => setCategoryFilter('')}
          />
          {categories.map((cat) => (
            <WebFilterPill
              key={cat}
              label={cat}
              active={categoryFilter === cat}
              onPress={() => setCategoryFilter(cat)}
            />
          ))}
        </WebFilterBar>

        {library.isLoading ? (
          <Spinner className="my-8" />
        ) : library.isError ? (
          <ErrorState
            description={library.error.message}
            onRetry={() => void library.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Images}
            title={hasFilters ? 'Không tìm thấy ảnh phù hợp' : 'Chưa có ảnh nào'}
            actionLabel={canUpload && !hasFilters ? 'Tải ảnh mới' : undefined}
            onAction={canUpload && !hasFilters ? () => setUploadOpen(true) : undefined}
          />
        ) : (
          <View className="-mx-2 flex-row flex-wrap">
            {items.map((item, index) => (
              <View key={item.id} className="mb-4 w-1/4 px-2">
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSelected(item)}
                  className="overflow-hidden rounded-card border border-border bg-surface hover:border-primary/45"
                >
                  <Image
                    source={{ uri: item.file_url }}
                    style={{ width: '100%', aspectRatio: 4 / 3 }}
                    contentFit="cover"
                    recyclingKey={item.id}
                  />
                  <View className="gap-1 p-3">
                    <Text variant="caption" weight="semibold" numberOfLines={1}>
                      {item.file_name || `Ảnh #${item.id}`}
                    </Text>
                    <View className="flex-row items-center justify-between gap-2">
                      <Text variant="tiny" tone="muted" numberOfLines={1} className="min-w-0 flex-1">
                        {item.category || 'Chưa phân loại'}
                      </Text>
                      <Pressable
                        hitSlop={6}
                        onPress={(e) => {
                          e.stopPropagation();
                          setViewer({ images: items.map((x) => x.file_url), index });
                        }}
                        className="rounded-md p-1 hover:bg-primary-soft"
                      >
                        <Eye size={14} color={colors.primary.DEFAULT} />
                      </Pressable>
                    </View>
                  </View>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </CollapsibleSectionCard>

      <WebModal
        visible={uploadOpen}
        title="Tải ảnh đính kèm bệnh án"
        size="md"
        onClose={() => {
          if (!uploading) setUploadOpen(false);
        }}
        closeOnEsc={!uploading}
        closeOnBackdrop={!uploading}
      >
        <View className="gap-4">
          <TextField
            label="Phân loại (tùy chọn)"
            placeholder="VD: Sẩn phù, phù mạch, phiếu khám..."
            value={category}
            onChange={setCategory}
          />
          <TextField
            label="Mô tả (tùy chọn)"
            value={description}
            onChange={setDescription}
          />
          <MediaUploadPanel
            onBusyChange={setUploading}
            context={{
              category: category.trim() || undefined,
              description: description.trim() || undefined,
              medical_record_id: recordId,
            }}
          />
        </View>
      </WebModal>

      <WebModal
        visible={selected !== null && viewer === null && confirmDeleteId === null}
        title="Chi tiết ảnh"
        size="md"
        onClose={() => setSelected(null)}
        footer={
          selected ? (
            <>
              {isOwner(selected) ? (
                <Button
                  title="Xóa tệp"
                  size="sm"
                  variant="danger-soft"
                  leftIcon={Trash2}
                  onPress={() => setConfirmDeleteId(selected.id)}
                />
              ) : null}
              <Button
                title="Xem toàn màn hình"
                size="sm"
                leftIcon={Eye}
                onPress={() => {
                  const idx = Math.max(
                    0,
                    items.findIndex((i) => i.id === selected.id),
                  );
                  setViewer({ images: items.map((i) => i.file_url), index: idx });
                }}
              />
            </>
          ) : undefined
        }
      >
        {selected ? (
          <View className="gap-3">
            <View className="overflow-hidden rounded-card border border-border">
              <Image
                source={{ uri: selected.file_url }}
                style={{ width: '100%', aspectRatio: 16 / 10 }}
                contentFit="contain"
              />
            </View>
            <Text variant="label" weight="bold">
              {selected.file_name || `Ảnh #${selected.id}`}
            </Text>
            <Text variant="caption" tone="muted">
              {selected.description || 'Chưa có mô tả'}
            </Text>
            <Text variant="tiny" tone="muted">
              {selected.category || 'Chưa phân loại'} · {formatDateTime(selected.created_at)}
            </Text>
          </View>
        ) : null}
      </WebModal>

      <ImageViewer
        visible={viewer !== null}
        images={viewer?.images ?? []}
        initialIndex={viewer?.index ?? 0}
        onClose={() => setViewer(null)}
      />

      <ConfirmDialog
        visible={confirmDeleteId !== null}
        title="Xóa tệp ảnh gốc?"
        description="Ảnh trong bệnh án đã đóng vẫn được giữ lại."
        destructive
        loading={remove.isPending}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (!confirmDeleteId) return;
          remove.mutate(confirmDeleteId, {
            onSuccess: () => {
              setConfirmDeleteId(null);
              setSelected(null);
              toast.success('Đã xóa ảnh khỏi kho.');
            },
          });
        }}
      />
    </View>
  );
}
