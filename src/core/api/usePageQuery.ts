import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';

import type { Page } from './client';
import type { PageParams } from './usePaginatedQuery';

export const WEB_DEFAULT_PAGE_SIZE = 10;

export type UsePageQueryOptions<T, TMeta extends object = object> = {
  queryKey: QueryKey;
  queryFn: (params: PageParams) => Promise<Page<T, TMeta>>;
  page: number;
  limit?: number;
  enabled?: boolean;
};

/**
 * Phân trang đánh số theo trang (`page`/`limit`) cho bảng Desktop Web.
 * Dùng `keepPreviousData` để chuyển trang mượt, không nhấp nháy khung bảng.
 */
export function usePageQuery<T, TMeta extends object = object>({
  queryKey,
  queryFn,
  page,
  limit = WEB_DEFAULT_PAGE_SIZE,
  enabled = true,
}: UsePageQueryOptions<T, TMeta>) {
  const safePage = Math.max(1, page);
  const query = useQuery({
    queryKey: [...queryKey, { page: safePage, limit }],
    queryFn: ({ signal }) => queryFn({ page: safePage, limit, signal }),
    placeholderData: keepPreviousData,
    enabled,
  });

  const items = query.data?.items ?? [];
  const total = query.data?.total ?? items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    ...query,
    items,
    total,
    page: Math.min(safePage, totalPages),
    pageSize: limit,
    totalPages,
    isInitialLoading: query.isLoading,
    isErrorOnly: query.isError && items.length === 0,
    errorDescription: query.error instanceof Error ? query.error.message : undefined,
  };
}
