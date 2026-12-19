import { ArrowRight, Edit3, Plus, ScanFace, Trash2 } from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import { shadowStyle } from '@/shared/theme';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  IconTile,
  InfoRow,
  Spinner,
  Text,
  WebDetailLayout,
  WebModal,
  WebPageHeader,
  WebStatusPill,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { ObservationForm, observationPayload } from '../ObservationForm';
import type { EpisodeInput, LesionEpisode, LesionLocation, LocationInput } from '../../types';

export type EpisodeDetailWebViewProps = {
  episodeId: string;
  episodeLoading: boolean;
  episodeError: string | null;
  onRetryEpisode: () => void;
  episode?: LesionEpisode;
  recordError: string | null;
  onRetryRecord: () => void;
  hasRecordData: boolean;
  writable: boolean;
  locations: readonly LesionLocation[];
  locationsLoading: boolean;
  locationsError: boolean;
  onRetryLocations: () => void;
  modal: 'episode' | 'location' | null;
  onOpenEditEpisode: () => void;
  onOpenAddLocation: () => void;
  onCloseModal: () => void;
  submittingModal: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onEditEpisode: (body: Omit<EpisodeInput, 'medical_record_id'>) => void;
  onCreateLocation: (body: LocationInput) => void;
  onRequestDeleteEpisode: () => void;
  onOpenLocation: (locationId: string) => void;
  onNavigateHome: () => void;
  onNavigateLesions: () => void;
};

/**
 * Chi tiết Đợt tổn thương trên Desktop Web:
 * - Bố cục 2 cột: Trái (Thông tin đợt), Phải (Lưới các Vị trí cơ thể + Thêm vị trí bằng WebModal).
 */
export function EpisodeDetailWebView({
  episodeId,
  episodeLoading,
  episodeError,
  onRetryEpisode,
  episode,
  recordError,
  onRetryRecord,
  hasRecordData,
  writable,
  locations,
  locationsLoading,
  locationsError,
  onRetryLocations,
  modal,
  onOpenEditEpisode,
  onOpenAddLocation,
  onCloseModal,
  submittingModal,
  onDirtyChange,
  onEditEpisode,
  onCreateLocation,
  onRequestDeleteEpisode,
  onOpenLocation,
  onNavigateHome,
  onNavigateLesions,
}: EpisodeDetailWebViewProps) {
  const episodeTags = episode
    ? [...episode.context_tags, episode.context_other].filter(Boolean)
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
              { label: episode?.name ?? 'Đợt tổn thương' },
            ]}
            title={episode?.name ?? 'Chi tiết đợt tổn thương'}
            subtitle={
              episode?.occurred_at
                ? `Xuất hiện lúc ${formatDateTime(episode.occurred_at)}`
                : 'Theo dõi các vị trí tổn thương và hình ảnh tiến triển thuộc đợt này.'
            }
            badge={
              hasRecordData ? (
                <WebStatusPill
                  label={writable ? 'Đang mở' : 'Chỉ xem'}
                  tone={writable ? 'primary' : 'neutral'}
                  size="md"
                />
              ) : undefined
            }
            actions={
              episode && writable ? (
                <>
                  <Button
                    title="Sửa đợt"
                    variant="outline"
                    size="sm"
                    leftIcon={Edit3}
                    onPress={onOpenEditEpisode}
                  />
                  <Button
                    title="Thêm vị trí"
                    size="sm"
                    leftIcon={Plus}
                    onPress={onOpenAddLocation}
                  />
                  <Button
                    title="Xóa đợt"
                    variant="danger-soft"
                    size="sm"
                    leftIcon={Trash2}
                    onPress={onRequestDeleteEpisode}
                  />
                </>
              ) : undefined
            }
          />

          {episodeLoading ? (
            <Card padding="lg" className="items-center py-12">
              <Spinner />
            </Card>
          ) : episodeError ? (
            <Card padding="lg">
              <ErrorState description={episodeError} onRetry={onRetryEpisode} />
            </Card>
          ) : !episode ? (
            <Card padding="lg">
              <EmptyState title="Không tìm thấy đợt tổn thương" />
            </Card>
          ) : (
            <WebDetailLayout
              asidePosition="left"
              asideWidth={380}
              aside={
                <Card padding="lg" className="gap-3.5">
                  <Text variant="h2">Thông tin đợt tổn thương</Text>
                  <Divider />
                  <InfoRow
                    label="Xuất hiện"
                    value={episode.occurred_at ? formatDateTime(episode.occurred_at) : 'Chưa rõ'}
                  />
                  <InfoRow label="Thuốc đã dùng" value={episode.medication_name || 'Không ghi nhận'} />
                  <InfoRow
                    label="Thời gian dùng trước đó"
                    value={
                      episode.medication_taken_ago
                        ? `${episode.medication_taken_ago} ${episode.medication_unit ?? ''}`
                        : '—'
                    }
                  />

                  <View className="gap-1.5 pt-1">
                    <Text variant="caption" weight="semibold" tone="muted">
                      Bối cảnh khởi phát
                    </Text>
                    {episodeTags.length > 0 ? (
                      <View className="flex-row flex-wrap gap-1.5">
                        {episodeTags.map((tag) => (
                          <View key={tag} className="rounded-full bg-surface-2 px-3 py-1">
                            <Text className="font-sans-medium text-[13.5px] text-text">{tag}</Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text className="text-[15px] text-muted">Không ghi nhận</Text>
                    )}
                  </View>

                  <Divider />

                  <View className="gap-1">
                    <Text variant="caption" weight="semibold" tone="muted">
                      Mô tả thêm
                    </Text>
                    <Text className="text-[15px] leading-[22px] text-text">
                      {episode.description || 'Chưa có mô tả cho đợt tổn thương này.'}
                    </Text>
                  </View>

                  {recordError ? (
                    <ErrorState description={recordError} onRetry={onRetryRecord} />
                  ) : null}

                  {hasRecordData && !writable ? (
                    <View className="rounded-input bg-surface-2 p-3">
                      <Text className="text-[14px] leading-[20px] text-muted">
                        Bệnh án đã đóng. Chỉ có thể xem dữ liệu đã ghi nhận.
                      </Text>
                    </View>
                  ) : null}
                </Card>
              }
              main={
                <View className="gap-4">
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text variant="h2">Vị trí cơ thể ({locations.length})</Text>
                    {writable ? (
                      <Button
                        title="Thêm vị trí"
                        variant="soft"
                        size="sm"
                        leftIcon={Plus}
                        onPress={onOpenAddLocation}
                      />
                    ) : null}
                  </View>

                  {locationsLoading ? (
                    <Card padding="lg" className="items-center py-10">
                      <Spinner />
                    </Card>
                  ) : locationsError ? (
                    <Card padding="lg">
                      <ErrorState onRetry={onRetryLocations} />
                    </Card>
                  ) : locations.length === 0 ? (
                    <Card padding="lg">
                      <EmptyState
                        icon={ScanFace}
                        title="Chưa ghi nhận vị trí cơ thể"
                        description="Thêm vị trí để tải ảnh tiến triển và so sánh 3 mốc thời gian."
                        actionLabel={writable ? 'Thêm vị trí đầu tiên' : undefined}
                        onAction={writable ? onOpenAddLocation : undefined}
                      />
                    </Card>
                  ) : (
                    <View className="-mx-2 flex-row flex-wrap">
                      {locations.map((location) => {
                        const tags = [...location.context_tags, location.context_other].filter(Boolean);
                        return (
                          <View key={location.lesion_location_id} className="mb-4 w-1/2 px-2">
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={location.body_part}
                              onPress={() => onOpenLocation(location.lesion_location_id)}
                              className="flex-1 justify-between gap-3.5 rounded-card border border-border bg-surface p-5 hover:border-primary/50 hover:bg-primary-soft/15 active:opacity-90"
                              style={shadowStyle.card}
                            >
                              <View className="gap-2.5">
                                <View className="flex-row items-start justify-between gap-2">
                                  <IconTile icon={ScanFace} tone="teal" size="md" />
                                  <WebStatusPill
                                    label={
                                      location.occurred_at
                                        ? formatDateTime(location.occurred_at)
                                        : 'Chưa rõ thời điểm'
                                    }
                                    tone="neutral"
                                  />
                                </View>

                                <Text variant="h3" className="text-[18px] leading-[25px]">
                                  {location.body_part}
                                </Text>

                                {tags.length > 0 ? (
                                  <View className="flex-row flex-wrap gap-1.5">
                                    {tags.slice(0, 3).map((tag) => (
                                      <View key={tag} className="rounded-full bg-surface-2 px-2.5 py-0.5">
                                        <Text className="text-[12.5px] text-muted">{tag}</Text>
                                      </View>
                                    ))}
                                  </View>
                                ) : null}
                              </View>

                              <View className="flex-row items-center justify-between border-t border-border/70 pt-3">
                                <Text weight="semibold" className="text-[14.5px] text-primary">
                                  So sánh 3 mốc &amp; ảnh
                                </Text>
                                <Icon as={ArrowRight} size={17} color="primary" />
                              </View>
                            </Pressable>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              }
            />
          )}
        </View>
      </ScrollView>

      <WebModal
        visible={modal !== null}
        onClose={onCloseModal}
        title={modal === 'episode' ? 'Sửa đợt tổn thương' : 'Thêm vị trí cơ thể'}
        size="md"
      >
        {modal && (
          <ObservationForm
            key={modal}
            mode={modal}
            initial={modal === 'episode' ? episode : undefined}
            loading={submittingModal}
            onDirtyChange={onDirtyChange}
            onCancel={onCloseModal}
            onSubmit={(values) => {
              const common = observationPayload(values);
              if (modal === 'episode') {
                onEditEpisode({
                  ...common,
                  name: values.name,
                  description: values.description || null,
                  medication_taken_ago:
                    values.medicationInterval == null ? null : String(values.medicationInterval),
                });
              } else {
                onCreateLocation({
                  ...common,
                  episode_id: episodeId,
                  body_part: values.body_part,
                  medication_take:
                    values.medicationInterval == null ? null : String(values.medicationInterval),
                });
              }
            }}
          />
        )}
      </WebModal>
    </View>
  );
}
