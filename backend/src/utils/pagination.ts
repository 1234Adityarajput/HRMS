import type { ApiPaginationMeta } from "@/types/api";

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export interface PaginationParams {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
}

export function normalizePagination(
  pageInput?: number | string | null,
  pageSizeInput?: number | string | null
): PaginationParams {
  const parsedPage = Number(pageInput);
  const parsedSize = Number(pageSizeInput);

  const page =
    Number.isFinite(parsedPage) && parsedPage >= 1
      ? Math.floor(parsedPage)
      : DEFAULT_PAGE;

  const pageSize =
    Number.isFinite(parsedSize) && parsedSize >= 1
      ? Math.min(Math.floor(parsedSize), MAX_PAGE_SIZE)
      : DEFAULT_PAGE_SIZE;

  return {
    page,
    pageSize,
    skip: (page - 1) * pageSize,
    take: pageSize,
  };
}

export function buildPaginationMeta(
  page: number,
  pageSize: number,
  totalItems: number
): ApiPaginationMeta {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  return {
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}
