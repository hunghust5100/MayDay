import { Image } from 'expo-image';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Maximize2,
  Plus,
  Trash2,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import { shadowStyle } from '@/shared/theme';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  InfoRow,
  Spinner,
  Text,
  WebModal,
  WebPageHeader,
  WebStatusPill,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { ObservationForm, observationPayload } from '../ObservationForm';
import { MILESTONES, PhotoForm } from '../PhotoForm';
import type {
  LesionEpisode,
  LesionLocation,
  LesionPhoto,
  LocationInput,
  Milestone,
  PhotoInput,
} from '../../types';

export type LocationDetailWebViewProps = {
  episodeId: string;
  locationId: string;
  loading: boolean;
  error: boolean;
  onRetryBase: () => void;
  episode?: LesionEpisode;
  location?: LesionLocation;
  recordError: string | null;
  onRetryRecord: () => void;
  hasRecordData: boolean;
  writable: boolean;
  photos: readonly LesionPhoto[];
  visiblePhotos: readonly LesionPhoto[];
  photosLoading: boolean;
  photosError: string | null;
  onRetryPhotos: () => void;
  onLoadMorePhotos: () => void;
  modal: 'location' | 'photo' | null;
  photoDraft?: LesionPhoto;
  defaultMilestone: Milestone;
  onOpenEditLocation: () => void;
  onOpenAddPhoto: (milestone?: Milestone) => void;
  onOpenEditPhoto: (photo: LesionPhoto) => void;
  onCloseModal: () => void;
  submittingLocation: boolean;
  submittingPhoto: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onEditLocation: (body: Omit<LocationInput, 'episode_id'>) => void;
  onSavePhoto: (body: PhotoInput) => void;
  onRequestDeleteLocation: () => void;
  onRequestDeletePhoto: (photoId: string) => void;
  onNavigateHome: () => void;
  onNavigateLesions: () => void;
  onNavigateEpisode: () => void;
};

function milestoneTone(milestone: Milestone) {
  if (milestone === 'start') return 'info' as const;
  if (milestone === 'peak') return 'danger' as const;
  return 'success' as const;
}

/**
 * Chi tiết Vị trí tổn thương trên Desktop Web:
 * - So sánh 3 mốc (`Khởi phát` · `Đỉnh điểm` · `Trở lại bình thường`) xếp **3 cột cạnh nhau**
 * - Thêm/sửa ảnh tiến triển & điểm ngứa/đau/rát qua `WebModal`
 * - Lightbox xem ảnh phóng to hỗ trợ phím mũi tên & Esc.
 */
export function LocationDetailWebView({
  episodeId,
  locationId,
  loading,
  error,
  onRetryBase,
  episode,
  location,
  recordError,
  onRetryRecord,
  hasRecordData,
  writable,
  photos,
  photosLoading,
  photosError,
  onRetryPhotos,
  modal,
  photoDraft,
  defaultMilestone,
  onOpenEditLocation,
  onOpenAddPhoto,
  onOpenEditPhoto,
  onCloseModal,
  submittingLocation,
  submittingPhoto,
  onDirtyChange,
  onEditLocation,
  onSavePhoto,
  onRequestDeleteLocation,
  onRequestDeletePhoto,
  onNavigateHome,
  onNavigateLesions,
  onNavigateEpisode,
}: LocationDetailWebViewProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [photoPage, setPhotoPage] = useState(1);
  const PHOTO_PAGE_SIZE = 10;
  const photoTotalPages = Math.max(1, Math.ceil(photos.length / PHOTO_PAGE_SIZE));
  const safePhotoPage = Math.min(photoPage, photoTotalPages);
  const pagedPhotos = useMemo(
    () => photos.slice((safePhotoPage - 1) * PHOTO_PAGE_SIZE, safePhotoPage * PHOTO_PAGE_SIZE),
    [photos, safePhotoPage],
  );
  const [annotatedPreview, setAnnotatedPreview] = useState<{ uri: string; caption: string } | null>(
    null,
  );

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    if (lightboxIndex === null && annotatedPreview === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxIndex(null);
        setAnnotatedPreview(null);
        return;
      }
      if (lightboxIndex !== null) {
        if (event.key === 'ArrowLeft') {
          setLightboxIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
        } else if (event.key === 'ArrowRight') {
          setLightboxIndex((prev) =>
            prev !== null && prev < photos.length - 1 ? prev + 1 : prev,
          );
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [annotatedPreview, lightboxIndex, photos.length]);

  const activePhoto = lightboxIndex !== null ? photos[lightboxIndex] : undefined;
  const locationTags = location
    ? [...location.context_tags, location.context_other].filter(Boolean)
    : [];

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1340px] gap-6">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Tổn thương da', onPress: onNavigateLesions },
              { label: episode?.name ?? 'Đợt tổn thương', onPress: onNavigateEpisode },
              { label: location?.body_part ?? 'Vị trí tổn thương' },
            ]}
            title={location?.body_part ?? 'Vị trí tổn thương'}
            subtitle={
              episode?.name
                ? `Thuộc đợt: ${episode.name} — So sánh ảnh theo 3 mốc Khởi phát, Đỉnh điểm và Trở lại bình thường.`
                : 'So sánh ảnh theo 3 mốc Khởi phát, Đỉnh điểm và Trở lại bình thường.'
            }
            actions={
              location && episode && writable ? (
                <>
                  <Button
                    title="Sửa vị trí"
                    variant="outline"
                    size="sm"
                    leftIcon={Edit3}
                    onPress={onOpenEditLocation}
                  />
                  <Button
                    title="Thêm ảnh tiến triển"
                    size="sm"
                    leftIcon={Plus}
                    onPress={() => onOpenAddPhoto('start')}
                  />
                  <Button
                    title="Xóa vị trí"
                    variant="danger-soft"
                    size="sm"
                    leftIcon={Trash2}
                    onPress={onRequestDeleteLocation}
                  />
                </>
              ) : undefined
            }
          />

          {loading ? (
            <Card padding="lg" className="items-center py-12">
              <Spinner />
            </Card>
          ) : error ? (
            <Card padding="lg">
              <ErrorState onRetry={onRetryBase} />
            </Card>
          ) : !location || !episode ? (
            <Card padding="lg">
              <EmptyState title="Không tìm thấy vị trí trong đợt này" />
            </Card>
          ) : (
            <>
              {/* Thẻ thông tin vị trí */}
              <Card padding="lg" className="gap-3">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <Text variant="h3">Thông tin vị trí</Text>
                  {hasRecordData && !writable ? (
                    <WebStatusPill label="Bệnh án đã đóng · Chỉ đọc" tone="neutral" />
                  ) : null}
                </View>
                <View className="flex-row flex-wrap gap-6">
                  <View className="min-w-[180px] flex-1">
                    <InfoRow
                      label="Xuất hiện"
                      value={location.occurred_at ? formatDateTime(location.occurred_at) : 'Chưa rõ'}
                    />
                  </View>
                  <View className="min-w-[180px] flex-1">
                    <InfoRow
                      label="Bối cảnh"
                      value={locationTags.length > 0 ? locationTags.join(', ') : 'Không ghi nhận'}
                    />
                  </View>
                  <View className="min-w-[180px] flex-1">
                    <InfoRow label="Thuốc đã dùng" value={location.medication_name || 'Không'} />
                  </View>
                  <View className="min-w-[180px] flex-1">
                    <InfoRow
                      label="Thời gian dùng trước đó"
                      value={
                        location.medication_take
                          ? `${location.medication_take} ${location.medication_unit ?? ''}`
                          : '—'
                      }
                    />
                  </View>
                </View>
                {recordError ? (
                  <ErrorState description={recordError} onRetry={onRetryRecord} />
                ) : null}
              </Card>

              {/* So sánh 3 mốc xếp 3 cột cạnh nhau */}
              <View className="gap-3">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <View className="gap-0.5">
                    <Text variant="h2">So sánh 3 mốc tiến triển</Text>
                    <Text className="text-[14.5px] text-muted">
                      Đặt cạnh nhau 3 mốc Khởi phát · Đỉnh điểm · Trở lại bình thường. Bấm vào ảnh để xem phóng to.
                    </Text>
                  </View>
                </View>

                <View className="flex-row items-stretch gap-4">
                  {MILESTONES.map((milestone) => {
                    const photo = photos.find((p) => p.milestone === milestone.value);
                    const photoIndex = photo ? photos.indexOf(photo) : -1;
                    return (
                      <Card key={milestone.value} padding="md" className="flex-1 justify-between gap-3">
                        <View className="gap-3">
                          <View className="flex-row items-center justify-between gap-2">
                            <Text variant="h3" className="text-[17px]">
                              {milestone.label}
                            </Text>
                            <WebStatusPill
                              label={photo ? 'Đã có ảnh' : 'Chưa có ảnh'}
                              tone={photo ? milestoneTone(milestone.value) : 'neutral'}
                            />
                          </View>

                          {photo ? (
                            <>
                              <Pressable
                                accessibilityRole="imagebutton"
                                accessibilityLabel={`Phóng to ảnh mốc ${milestone.label}`}
                                onPress={() => setLightboxIndex(photoIndex)}
                                className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-surface-2"
                              >
                                <Image
                                  source={{ uri: photo.attachment.file_url }}
                                  style={{ width: '100%', height: '100%' }}
                                  contentFit="cover"
                                  transition={150}
                                />
                                <View className="absolute bottom-2 right-2 flex-row items-center gap-1 rounded-full bg-black/60 px-2.5 py-1">
                                  <Icon as={Maximize2} size={13} color="on-primary" />
                                  <Text className="font-sans-semibold text-[11.5px] text-on-primary">
                                    Phóng to
                                  </Text>
                                </View>
                              </Pressable>

                              <Text className="text-[13.5px] text-muted">
                                Chụp lúc: {photo.taken_at ? formatDateTime(photo.taken_at) : 'Chưa rõ'}
                              </Text>

                              <View className="flex-row gap-2">
                                <View className="flex-1 items-center rounded-input bg-bg py-2">
                                  <Text className="text-[12px] text-muted">Ngứa</Text>
                                  <Text weight="bold" className="text-[16px] text-text">
                                    {photo.itch_score ?? '—'}
                                  </Text>
                                </View>
                                <View className="flex-1 items-center rounded-input bg-bg py-2">
                                  <Text className="text-[12px] text-muted">Đau</Text>
                                  <Text weight="bold" className="text-[16px] text-text">
                                    {photo.pain_score ?? '—'}
                                  </Text>
                                </View>
                                <View className="flex-1 items-center rounded-input bg-bg py-2">
                                  <Text className="text-[12px] text-muted">Rát</Text>
                                  <Text weight="bold" className="text-[16px] text-text">
                                    {photo.burn_score ?? '—'}
                                  </Text>
                                </View>
                              </View>
                            </>
                          ) : (
                            <View className="aspect-[4/3] items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-bg/70 p-4">
                              <Icon as={Camera} size={24} color="subtle" />
                              <Text align="center" className="text-[14.5px] text-muted">
                                Chưa có ảnh ở mốc {milestone.label.toLowerCase()}
                              </Text>
                            </View>
                          )}
                        </View>

                        {writable ? (
                          photo ? (
                            <Button
                              title="Sửa điểm mốc này"
                              variant="soft"
                              size="sm"
                              onPress={() => onOpenEditPhoto(photo)}
                            />
                          ) : (
                            <Button
                              title={`Thêm ảnh ${milestone.label}`}
                              variant="outline"
                              size="sm"
                              leftIcon={Plus}
                              onPress={() => onOpenAddPhoto(milestone.value)}
                            />
                          )
                        ) : null}
                      </Card>
                    );
                  })}
                </View>
              </View>

              {/* Lịch sử ảnh */}
              <View className="gap-3">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <Text variant="h2">Lịch sử ảnh tiến triển ({photos.length})</Text>
                  {writable ? (
                    <Button
                      title="Thêm ảnh tiến triển"
                      variant="soft"
                      size="sm"
                      leftIcon={Plus}
                      onPress={() => onOpenAddPhoto('start')}
                    />
                  ) : null}
                </View>

                {photosLoading ? (
                  <Card padding="lg" className="items-center py-10">
                    <Spinner />
                  </Card>
                ) : photosError ? (
                  <Card padding="lg">
                    <ErrorState description={photosError} onRetry={onRetryPhotos} />
                  </Card>
                ) : photos.length === 0 ? (
                  <Card padding="lg">
                    <EmptyState
                      icon={Camera}
                      title="Chưa có ảnh tiến triển"
                      description="Chọn ảnh từ kho hoặc tải ảnh mới để ghi nhận điểm ngứa, đau, rát."
                      actionLabel={writable ? 'Thêm ảnh tiến triển' : undefined}
                      onAction={writable ? () => onOpenAddPhoto('start') : undefined}
                    />
                  </Card>
                ) : (
                  <>
                    <View className="-mx-2.5 flex-row flex-wrap">
                      {pagedPhotos.map((photo, index) => {
                        const globalIndex = (safePhotoPage - 1) * PHOTO_PAGE_SIZE + index;
                        const milestoneLabel =
                          MILESTONES.find((m) => m.value === photo.milestone)?.label ?? photo.milestone;
                        return (
                          <View key={photo.photo_id} className="mb-5 w-1/2 px-2.5 xl:w-1/3">
                            <Card padding="md" className="flex-1 justify-between gap-3" style={shadowStyle.card}>
                              <View className="gap-3">
                                <View className="flex-row items-center justify-between gap-2">
                                  <WebStatusPill
                                    label={milestoneLabel}
                                    tone={milestoneTone(photo.milestone)}
                                    size="md"
                                  />
                                  <Text className="text-[13.5px] text-muted">
                                    {photo.taken_at ? formatDateTime(photo.taken_at) : 'Chưa rõ'}
                                  </Text>
                                </View>

                                <Pressable
                                  accessibilityRole="imagebutton"
                                  accessibilityLabel={`Phóng to ảnh ${milestoneLabel}`}
                                  onPress={() => setLightboxIndex(globalIndex)}
                                  className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-surface-2"
                                >
                                  <Image
                                    source={{ uri: photo.attachment.file_url }}
                                    style={{ width: '100%', height: '100%' }}
                                    contentFit="cover"
                                    transition={150}
                                  />
                                  <View className="absolute bottom-2 right-2 flex-row items-center gap-1 rounded-full bg-black/60 px-2.5 py-1">
                                    <Icon as={Maximize2} size={13} color="on-primary" />
                                    <Text className="font-sans-semibold text-[11.5px] text-on-primary">
                                      Phóng to
                                    </Text>
                                  </View>
                                </Pressable>

                                <View className="gap-1">
                                  <InfoRow
                                    label="Ngứa / Đau / Rát"
                                    value={`${photo.itch_score ?? '—'} / ${photo.pain_score ?? '—'} / ${photo.burn_score ?? '—'}`}
                                  />
                                  {photo.hives_count != null ? (
                                    <InfoRow label="Số nốt sẩn" value={photo.hives_count} />
                                  ) : null}
                                  {photo.local_auas != null ? (
                                    <InfoRow
                                      label="AUAS cục bộ"
                                      value={photo.local_auas}
                                    />
                                  ) : null}
                                </View>

                                {photo.annotated_url ? (
                                  <View className="gap-1.5 rounded-input border border-border bg-bg p-2.5">
                                    <Text className="text-[13px] font-sans-semibold text-muted">
                                      Ảnh phân tích vùng tổn thương
                                    </Text>
                                    <Pressable
                                      onPress={() =>
                                        setAnnotatedPreview({
                                          uri: photo.annotated_url!,
                                          caption: `${milestoneLabel} · Ảnh phân tích`,
                                        })
                                      }
                                      className="h-[110px] w-full overflow-hidden rounded-lg bg-surface-2"
                                    >
                                      <Image
                                        source={{ uri: photo.annotated_url }}
                                        style={{ width: '100%', height: '100%' }}
                                        contentFit="cover"
                                      />
                                    </Pressable>
                                  </View>
                                ) : null}
                              </View>

                              {writable ? (
                                <View className="gap-2 pt-1">
                                  <Divider />
                                  <View className="flex-row gap-2 pt-1">
                                    <Button
                                      title="Sửa mốc & điểm"
                                      variant="soft"
                                      size="sm"
                                      className="flex-1"
                                      onPress={() => onOpenEditPhoto(photo)}
                                    />
                                    <Button
                                      title="Gỡ ảnh"
                                      variant="ghost"
                                      size="sm"
                                      onPress={() => onRequestDeletePhoto(photo.photo_id)}
                                    />
                                  </View>
                                </View>
                              ) : null}
                            </Card>
                          </View>
                        );
                      })}
                    </View>

                    {photoTotalPages > 1 && (
                      <View className="flex-row items-center justify-between pt-2">
                        <Text variant="caption" tone="muted">
                          Trang {safePhotoPage} / {photoTotalPages}
                        </Text>
                        <View className="flex-row items-center gap-1.5">
                          <Button
                            title="Trước"
                            size="sm"
                            variant="outline"
                            disabled={safePhotoPage <= 1}
                            onPress={() => setPhotoPage(safePhotoPage - 1)}
                          />
                          <Button
                            title="Sau"
                            size="sm"
                            variant="outline"
                            disabled={safePhotoPage >= photoTotalPages}
                            onPress={() => setPhotoPage(safePhotoPage + 1)}
                          />
                        </View>
                      </View>
                    )}
                  </>
                )}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* Form sửa vị trí / thêm & sửa ảnh tiến triển */}
      <WebModal
        visible={modal !== null}
        onClose={onCloseModal}
        title={
          modal === 'location'
            ? 'Sửa thông tin vị trí'
            : photoDraft
              ? 'Sửa mốc và điểm số ảnh'
              : 'Thêm ảnh tiến triển'
        }
        size="md"
      >
        {modal === 'location' && (
          <ObservationForm
            mode="location"
            initial={location}
            loading={submittingLocation}
            onDirtyChange={onDirtyChange}
            onCancel={onCloseModal}
            onSubmit={(values) =>
              onEditLocation({
                ...observationPayload(values),
                body_part: values.body_part,
                medication_take:
                  values.medicationInterval == null ? null : String(values.medicationInterval),
              })
            }
          />
        )}
        {modal === 'photo' && episode && (
          <PhotoForm
            key={photoDraft?.photo_id ?? `new-${defaultMilestone}`}
            episodeId={episodeId}
            locationId={locationId}
            recordId={episode.medical_record_id}
            initial={photoDraft}
            defaultMilestone={defaultMilestone}
            loading={submittingPhoto}
            onDirtyChange={onDirtyChange}
            onCancel={onCloseModal}
            onSubmit={onSavePhoto}
          />
        )}
      </WebModal>

      {/* Lightbox xem ảnh phóng to trên Desktop Web */}
      <Modal
        visible={lightboxIndex !== null || annotatedPreview !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          setLightboxIndex(null);
          setAnnotatedPreview(null);
        }}
      >
        <View className="flex-1 items-center justify-between bg-black/90 p-6">
          <View className="w-full max-w-[1160px] flex-row items-center justify-between">
            <Text weight="semibold" tone="inverse" className="text-[16px]">
              {annotatedPreview
                ? annotatedPreview.caption
                : activePhoto
                  ? `${MILESTONES.find((m) => m.value === activePhoto.milestone)?.label ?? ''} · ${(lightboxIndex ?? 0) + 1} / ${photos.length}`
                  : ''}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng xem ảnh"
              onPress={() => {
                setLightboxIndex(null);
                setAnnotatedPreview(null);
              }}
              className="h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            >
              <Icon as={X} size={22} color="on-primary" />
            </Pressable>
          </View>

          <View className="w-full max-w-[1160px] flex-1 flex-row items-center justify-center gap-4 py-4">
            {lightboxIndex !== null && photos.length > 1 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ảnh trước"
                disabled={lightboxIndex <= 0}
                onPress={() => setLightboxIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
                className="h-12 w-12 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-30"
              >
                <Icon as={ChevronLeft} size={24} color="on-primary" />
              </Pressable>
            ) : null}

            <View className="h-full max-h-[76vh] flex-1 items-center justify-center">
              {(annotatedPreview?.uri || activePhoto?.attachment.file_url) ? (
                <Image
                  source={{ uri: annotatedPreview?.uri ?? activePhoto?.attachment.file_url }}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="contain"
                />
              ) : null}
            </View>

            {lightboxIndex !== null && photos.length > 1 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ảnh tiếp theo"
                disabled={lightboxIndex >= photos.length - 1}
                onPress={() =>
                  setLightboxIndex((i) => (i !== null && i < photos.length - 1 ? i + 1 : i))
                }
                className="h-12 w-12 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-30"
              >
                <Icon as={ChevronRight} size={24} color="on-primary" />
              </Pressable>
            ) : null}
          </View>

          {activePhoto && !annotatedPreview ? (
            <View className="rounded-full bg-white/15 px-5 py-2.5">
              <Text tone="inverse" className="text-[15px]">
                {activePhoto.taken_at ? `Chụp lúc ${formatDateTime(activePhoto.taken_at)} · ` : ''}
                Ngứa {activePhoto.itch_score ?? '—'} · Đau {activePhoto.pain_score ?? '—'} · Rát{' '}
                {activePhoto.burn_score ?? '—'}
              </Text>
            </View>
          ) : (
            <View />
          )}
        </View>
      </Modal>
    </View>
  );
}
