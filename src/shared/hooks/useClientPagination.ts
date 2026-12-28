import { useMemo, useState } from 'react';

import { WEB_DEFAULT_PAGE_SIZE } from '@/core/api/usePageQuery';

/**
 * Phân trang đánh số phía client cho các bảng tải trọn danh sách (RBAC, Danh mục y khoa, Phòng khám…).
 * Tự động kẹp `page` về trong `[1, totalPages]` khi dữ liệu lọc ngắn lại.
 */
export function useClientPagination<T>(items: readonly T[], pageSize = WEB_DEFAULT_PAGE_SIZE) {
  const [rawPage, setPage] = useState(1);
  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(1, rawPage), totalPages);

  const pageItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, page, pageSize]);

  const pagination = useMemo(
    () => ({
      page,
      totalPages,
      pageSize,
      onPageChange: (next: number) => setPage(Math.min(Math.max(1, next), totalPages)),
    }),
    [page, totalPages, pageSize],
  );

  return {
    page,
    totalPages,
    totalCount,
    pageSize,
    pageItems,
    setPage,
    pagination,
  };
}
