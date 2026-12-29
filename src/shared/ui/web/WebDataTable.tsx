import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View, type ViewStyle } from 'react-native';

import { shadowStyle } from '@/shared/theme';
import { cn } from '@/shared/utils';

import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Skeleton } from '../skeleton/Skeleton';
import { EmptyState, ErrorState } from '../states/EmptyState';
import { Text } from '../text/Text';

export type WebTableAlign = 'left' | 'center' | 'right';

export type WebTableColumn<T> = {
  key: string;
  header: string | ReactNode;
  /** Chiều rộng cố định theo px (nếu không đặt sẽ dùng `flex`). */
  width?: number;
  minWidth?: number;
  /** Tỷ lệ co giãn khi không truyền `width` (mặc định 1). */
  flex?: number;
  align?: WebTableAlign;
  /** Cho phép nội dung ô không bị cắt bởi `overflow-hidden` (mặc định tự bật cho cột `align: 'right'`). */
  allowOverflow?: boolean;
  render: (item: T, index: number) => ReactNode;
  headerClassName?: string;
  cellClassName?: string;
};

export type WebTablePagination = {
  page: number;
  totalPages: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
};

export type WebDataTableProps<T> = {
  columns: readonly WebTableColumn<T>[];
  data: readonly T[];
  keyExtractor: (item: T, index: number) => string;
  onRowPress?: (item: T, index: number) => void;
  rowClassName?: (item: T, index: number) => string | undefined;
  loading?: boolean;
  skeletonRows?: number;
  error?: boolean;
  errorTitle?: string;
  errorDescription?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: LucideIcon;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  /** Chế độ "Tải thêm" tích hợp `usePaginatedQuery`. */
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  loadMoreLabel?: string;
  /** Tổng số bản ghi (nếu API trả về `total`). */
  totalCount?: number;
  /** Chế độ phân trang theo số trang (tùy chọn). */
  pagination?: WebTablePagination;
  /** Bề rộng tối thiểu của bảng trước khi cuộn ngang. */
  minTableWidth?: number;
  /** Nội dung bổ sung ở thanh chân bảng. */
  footer?: ReactNode;
  className?: string;
};

const ALIGN_CELL_CLASS: Record<WebTableAlign, string> = {
  left: '',
  center: 'items-center',
  right: 'items-end',
};

const ALIGN_TEXT_CLASS: Record<WebTableAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

function buildPageRange(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

function getColumnStyle<T>(col: WebTableColumn<T>): ViewStyle {
  if (col.width !== undefined) {
    return {
      width: col.width,
      minWidth: col.minWidth ?? col.width,
      flexShrink: 0,
    };
  }
  return {
    flex: col.flex ?? 1,
    minWidth: col.minWidth ?? 96,
  };
}

/** Bảng dữ liệu Desktop Web: header nền `bg-surface-2`, hover hàng, skeleton/empty/error và tải thêm/phân trang. */
export function WebDataTable<T>({
  columns,
  data,
  keyExtractor,
  onRowPress,
  rowClassName,
  loading = false,
  skeletonRows = 6,
  error = false,
  errorTitle,
  errorDescription,
  onRetry,
  emptyTitle = 'Chưa có dữ liệu',
  emptyDescription,
  emptyIcon,
  emptyActionLabel,
  onEmptyAction,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  loadMoreLabel = 'Tải thêm',
  totalCount,
  pagination,
  minTableWidth,
  footer,
  className,
}: WebDataTableProps<T>) {
  const showFooter =
    !loading &&
    !error &&
    (data.length > 0 || Boolean(footer)) &&
    (Boolean(hasMore && onLoadMore) ||
      Boolean(pagination && pagination.totalPages > 1) ||
      totalCount !== undefined ||
      Boolean(footer));

  const tableContent = (
    <View style={minTableWidth ? { minWidth: minTableWidth, flex: 1 } : { width: '100%' }}>
      {/* Header row */}
      <View className="flex-row items-center gap-2.5 border-b border-border bg-surface-2 px-3 py-2.5">
        {columns.map((col) => {
          const align = col.align ?? 'left';
          return (
            <View
              key={col.key}
              className={cn('min-w-0 justify-center overflow-hidden', ALIGN_CELL_CLASS[align], col.headerClassName)}
              style={getColumnStyle(col)}
            >
              {typeof col.header === 'string' ? (
                <Text
                  className={cn(
                    'font-sans-semibold text-xs text-muted',
                    ALIGN_TEXT_CLASS[align],
                  )}
                  numberOfLines={1}
                >
                  {col.header}
                </Text>
              ) : (
                col.header
              )}
            </View>
          );
        })}
      </View>

      {/* Body */}
      {loading ? (
        <View>
          {Array.from({ length: skeletonRows }).map((_, rowIdx) => (
            <View
              key={`skeleton-${rowIdx}`}
              className={cn(
                'flex-row items-center gap-2.5 px-3 py-2.5',
                rowIdx < skeletonRows - 1 && 'border-b border-border/60',
              )}
            >
              {columns.map((col, colIdx) => {
                const align = col.align ?? 'left';
                const pct = colIdx === 0 ? '78%' : colIdx === columns.length - 1 ? '55%' : '66%';
                return (
                  <View
                    key={col.key}
                    className={cn('min-w-0 justify-center', ALIGN_CELL_CLASS[align])}
                    style={getColumnStyle(col)}
                  >
                    <Skeleton width={col.width ? Math.min(col.width - 16, 96) : pct} height={15} />
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      ) : error ? (
        <ErrorState
          title={errorTitle}
          description={errorDescription}
          onRetry={onRetry}
          className="py-12"
        />
      ) : data.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          icon={emptyIcon}
          actionLabel={emptyActionLabel}
          onAction={onEmptyAction}
          className="py-12"
        />
      ) : (
        <View>
          {data.map((item, index) => {
            const key = keyExtractor(item, index);
            const isLast = index === data.length - 1;
            const customRowClass = rowClassName?.(item, index);
            const cells = columns.map((col) => {
              const align = col.align ?? 'left';
              const unclipped = col.allowOverflow ?? align === 'right';
              return (
                <View
                  key={col.key}
                  className={cn(
                    'min-w-0 justify-center',
                    unclipped ? 'overflow-visible' : 'overflow-hidden',
                    ALIGN_CELL_CLASS[align],
                    col.cellClassName,
                  )}
                  style={getColumnStyle(col)}
                >
                  {col.render(item, index)}
                </View>
              );
            });

            if (onRowPress) {
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  onPress={() => onRowPress(item, index)}
                  className={cn(
                    'flex-row items-center gap-2.5 bg-surface px-3 py-2 hover:bg-primary-soft/25 active:bg-primary-soft/45',
                    !isLast && 'border-b border-border/70',
                    customRowClass,
                  )}
                >
                  {cells}
                </Pressable>
              );
            }

            return (
              <View
                key={key}
                className={cn(
                  'flex-row items-center gap-2.5 bg-surface px-3 py-2 hover:bg-bg/75',
                  !isLast && 'border-b border-border/70',
                  customRowClass,
                )}
              >
                {cells}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );

  const rangeLabel = (() => {
    if (totalCount === undefined) {
      return `Hiển thị ${data.length} mục`;
    }
    if (data.length === 0) {
      return `0 / ${totalCount}`;
    }
    if (pagination) {
      const size = pagination.pageSize ?? Math.max(data.length, 1);
      const start = (pagination.page - 1) * size + 1;
      const end = Math.min(start + data.length - 1, totalCount);
      return `Hiển thị ${start}–${end} / ${totalCount}`;
    }
    return `Hiển thị ${data.length} / ${totalCount}`;
  })();

  const pageNumbers =
    pagination && pagination.totalPages > 1
      ? buildPageRange(pagination.page, pagination.totalPages)
      : [];

  return (
    <View
      className={cn('w-full overflow-hidden rounded-card border border-border bg-surface', className)}
      style={shadowStyle.card}
    >
      {minTableWidth ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {tableContent}
        </ScrollView>
      ) : (
        tableContent
      )}

      {showFooter && (
        <View className="flex-row flex-wrap items-center justify-between gap-2.5 border-t border-border bg-bg/50 px-3 py-2">
          <View className="flex-row items-center gap-3">
            <Text variant="caption" tone="muted">
              {rangeLabel}
            </Text>
            {footer}
          </View>

          <View className="flex-row items-center gap-2">
            {pagination && pagination.totalPages > 1 ? (
              <View className="flex-row items-center gap-1">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Trang trước"
                  disabled={pagination.page <= 1}
                  onPress={() => pagination.onPageChange(pagination.page - 1)}
                  className={cn(
                    'h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface hover:bg-surface-2',
                    pagination.page <= 1 && 'opacity-40',
                  )}
                >
                  <Icon as={ChevronLeft} size={15} color="text" />
                </Pressable>

                {pageNumbers.map((entry, idx) =>
                  entry === 'ellipsis' ? (
                    <View key={`ellipsis-${idx}`} className="h-8 w-7 items-center justify-center">
                      <Text variant="caption" tone="subtle">
                        …
                      </Text>
                    </View>
                  ) : (
                    <Pressable
                      key={entry}
                      accessibilityRole="button"
                      accessibilityLabel={`Trang ${entry}`}
                      accessibilityState={{ selected: entry === pagination.page }}
                      onPress={() => {
                        if (entry !== pagination.page) pagination.onPageChange(entry);
                      }}
                      className={cn(
                        'h-8 min-w-[32px] items-center justify-center rounded-lg border px-2',
                        entry === pagination.page
                          ? 'border-primary bg-primary'
                          : 'border-border bg-surface hover:border-primary/40 hover:bg-surface-2',
                      )}
                    >
                      <Text
                        variant="caption"
                        weight="semibold"
                        className={entry === pagination.page ? 'text-on-primary' : 'text-text'}
                      >
                        {entry}
                      </Text>
                    </Pressable>
                  ),
                )}

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Trang sau"
                  disabled={pagination.page >= pagination.totalPages}
                  onPress={() => pagination.onPageChange(pagination.page + 1)}
                  className={cn(
                    'h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface hover:bg-surface-2',
                    pagination.page >= pagination.totalPages && 'opacity-40',
                  )}
                >
                  <Icon as={ChevronRight} size={15} color="text" />
                </Pressable>
              </View>
            ) : null}

            {hasMore && onLoadMore ? (
              <Button
                title={loadMoreLabel}
                variant="soft"
                size="xs"
                loading={loadingMore}
                onPress={onLoadMore}
                className="px-3.5"
              />
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
}
