import { ArrowRight, CalendarClock, Pill, Plus, ScanFace } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { RecordSelector } from '@/features/medical-records';
import { shadowStyle } from '@/shared/theme';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  IconTile,
  Spinner,
  Text,
  WebModal,
  WebPageHeader,
  WebStatusPill,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { ObservationForm, observationPayload } from '../ObservationForm';
import type { EpisodeInput, LesionEpisode } from '../../types';

export type LesionsWebViewProps = {
  recordId: number | null;
  onChangeRecordId: (id: number) => void;
  recordError: string | null;
  onRetryRecord: () => void;
  hasRecordData: boolean;
  writable: boolean;
  episodes: readonly LesionEpisode[];
  visibleEpisodes: readonly LesionEpisode[];
  episodesLoading: boolean;
  episodesError: string | null;
  onRetryEpisodes: () => void;
  onLoadMore: () => void;
  modalOpen: boolean;
  onOpenModal: () => void;
  onCloseModal: () => void;
  creating: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onCreateEpisode: (body: EpisodeInput) => void;
  onOpenEpisode: (episodeId: string) => void;
  onNavigateHome: () => void;
  onNavigateTracking: () => void;
};

/**
 * Danh sách Đợt tổn thương da trên Desktop Web:
 * - Bộ chọn bệnh án + Lưới thẻ 2–3 cột các đợt tổn thương
 * - Tạo đợt mới bằng `WebModal`.
 */
export function LesionsWebView({
  recordId,
  onChangeRecordId,
  recordError,
  onRetryRecord,
  hasRecordData,
  writable,
  episodes,
  episodesLoading,
  episodesError,
  onRetryEpisodes,
  modalOpen,
  onOpenModal,
  onCloseModal,
  creating,
  onDirtyChange,
  onCreateEpisode,
  onOpenEpisode,
  onNavigateHome,
  onNavigateTracking,
}: LesionsWebViewProps) {
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;
  const totalPages = Math.max(1, Math.ceil(episodes.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedEpisodes = useMemo(
    () => episodes.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [episodes, safePage],
  );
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
              { label: 'Tổng quan theo dõi', onPress: onNavigateTracking },
              { label: 'Tổn thương da' },
            ]}
            title="Theo dõi tổn thương da"
            actions={
              <Button
                title="Ghi nhận đợt tổn thương"
                size="sm"
                leftIcon={Plus}
                disabled={!recordId || !writable}
                onPress={onOpenModal}
              />
            }
          />

          <Card padding="md" className="gap-3">
            <RecordSelector
              value={recordId}
              onChange={onChangeRecordId}
              preferActive
              presentation="dialog"
            />
            {recordError ? (
              <ErrorState description={recordError} onRetry={onRetryRecord} />
            ) : null}
            {recordId && !writable && hasRecordData ? (
              <View className="rounded-input bg-surface-2 px-3.5 py-2.5">
                <Text className="text-[14.5px] text-muted">
                  Bệnh án này đã đóng. Bạn có thể xem lại các đợt tổn thương cũ hoặc chọn bệnh án đang chờ / đang khám để ghi nhận đợt mới.
                </Text>
              </View>
            ) : null}
          </Card>

          {episodesLoading ? (
            <Card padding="lg" className="items-center py-12">
              <Spinner />
            </Card>
          ) : episodesError ? (
            <Card padding="lg">
              <ErrorState description={episodesError} onRetry={onRetryEpisodes} />
            </Card>
          ) : episodes.length === 0 ? (
            <Card padding="lg">
              <EmptyState
                icon={ScanFace}
                title="Chưa có đợt tổn thương"
                description="Ghi nhận đợt tổn thương đầu tiên để theo dõi vị trí và hình ảnh theo mốc Khởi phát · Đỉnh điểm · Trở lại bình thường."
                actionLabel={recordId && writable ? 'Ghi nhận đợt tổn thương' : undefined}
                onAction={recordId && writable ? onOpenModal : undefined}
              />
            </Card>
          ) : (
            <View className="gap-4">
              <View className="flex-row items-center justify-between">
                <Text variant="h2">Các đợt tổn thương ({episodes.length})</Text>
              </View>

              <View className="-mx-2.5 flex-row flex-wrap">
                {pagedEpisodes.map((episode) => {
                  const tags = [...episode.context_tags, episode.context_other].filter(Boolean);
                  return (
                    <View key={episode.episode_id} className="mb-5 w-1/2 px-2.5 xl:w-1/3">
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={episode.name}
                        onPress={() => onOpenEpisode(episode.episode_id)}
                        className="flex-1 justify-between gap-4 rounded-card border border-border bg-surface p-5 hover:border-primary/50 hover:bg-primary-soft/15 active:opacity-90"
                        style={shadowStyle.card}
                      >
                        <View className="gap-3">
                          <View className="flex-row items-start justify-between gap-3">
                            <IconTile icon={ScanFace} tone="teal" size="md" />
                            <WebStatusPill
                              label={
                                episode.occurred_at
                                  ? formatDateTime(episode.occurred_at)
                                  : 'Chưa rõ thời điểm'
                              }
                              tone="neutral"
                            />
                          </View>

                          <View className="gap-1">
                            <Text variant="h3" className="text-[18px] leading-[25px]" numberOfLines={2}>
                              {episode.name}
                            </Text>
                            {episode.description ? (
                              <Text className="text-[14.5px] leading-[21px] text-muted" numberOfLines={2}>
                                {episode.description}
                              </Text>
                            ) : (
                              <Text className="text-[14.5px] text-subtle">Chưa có mô tả chi tiết</Text>
                            )}
                          </View>

                          {tags.length > 0 && (
                            <View className="flex-row flex-wrap gap-1.5">
                              {tags.slice(0, 3).map((tag) => (
                                <View
                                  key={tag}
                                  className="rounded-full bg-surface-2 px-2.5 py-1"
                                >
                                  <Text className="font-sans-medium text-[12.5px] text-text">
                                    {tag}
                                  </Text>
                                </View>
                              ))}
                              {tags.length > 3 ? (
                                <View className="rounded-full bg-surface-2 px-2.5 py-1">
                                  <Text className="font-sans-medium text-[12.5px] text-muted">
                                    +{tags.length - 3}
                                  </Text>
                                </View>
                              ) : null}
                            </View>
                          )}
                        </View>

                        <View className="gap-2 border-t border-border/70 pt-3">
                          {episode.medication_name ? (
                            <View className="flex-row items-center gap-1.5">
                              <Icon as={Pill} size={14} color="muted" />
                              <Text className="text-[13.5px] text-muted" numberOfLines={1}>
                                Đã dùng: {episode.medication_name}
                              </Text>
                            </View>
                          ) : (
                            <View className="flex-row items-center gap-1.5">
                              <Icon as={CalendarClock} size={14} color="subtle" />
                              <Text className="text-[13.5px] text-subtle">
                                Tạo lúc {formatDateTime(episode.created_at)}
                              </Text>
                            </View>
                          )}

                          <View className="flex-row items-center justify-between">
                            <Text weight="semibold" className="text-[15px] text-primary">
                              Xem vị trí &amp; ảnh tiến triển
                            </Text>
                            <Icon as={ArrowRight} size={17} color="primary" />
                          </View>
                        </View>
                      </Pressable>
                    </View>
                  );
                })}
              </View>

              {totalPages > 1 && (
                <View className="flex-row items-center justify-between pt-2">
                  <Text variant="caption" tone="muted">
                    Trang {safePage} / {totalPages}
                  </Text>
                  <View className="flex-row items-center gap-1.5">
                    <Button
                      title="Trước"
                      size="sm"
                      variant="outline"
                      disabled={safePage <= 1}
                      onPress={() => setPage(safePage - 1)}
                    />
                    <Button
                      title="Sau"
                      size="sm"
                      variant="outline"
                      disabled={safePage >= totalPages}
                      onPress={() => setPage(safePage + 1)}
                    />
                  </View>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <WebModal
        visible={modalOpen}
        onClose={onCloseModal}
        title="Ghi nhận đợt tổn thương"
        size="md"
      >
        {modalOpen && (
          <ObservationForm
            mode="episode"
            loading={creating}
            onDirtyChange={onDirtyChange}
            onCancel={onCloseModal}
            onSubmit={(values) => {
              if (!recordId) return;
              onCreateEpisode({
                ...observationPayload(values),
                medical_record_id: recordId,
                name: values.name,
                description: values.description || null,
                medication_taken_ago:
                  values.medicationInterval == null ? null : String(values.medicationInterval),
              });
            }}
          />
        )}
      </WebModal>
    </View>
  );
}
