export type SortOrder = "asc" | "desc";

export interface SearchFilterParams {
  search?: string;
  sortBy?: string;
  sortOrder: SortOrder;
}

export function normalizeSearchTerm(input?: string | null): string | undefined {
  if (!input) return undefined;
  const trimmed = input.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 120) : undefined;
}

export function resolveSortOrder(
  input?: string | null,
  fallback: SortOrder = "desc"
): SortOrder {
  if (input === "asc" || input === "desc") {
    return input;
  }
  return fallback;
}

export function resolveAllowedSortField<T extends string>(
  requested: string | null | undefined,
  allowedFields: readonly T[],
  fallback: T
): T {
  if (requested && (allowedFields as readonly string[]).includes(requested)) {
    return requested as T;
  }
  return fallback;
}

export function buildCaseInsensitiveSearchFilter(
  search: string | undefined,
  fields: readonly string[]
): Record<string, unknown> | undefined {
  if (!search || fields.length === 0) {
    return undefined;
  }

  return {
    OR: fields.map((field) => ({
      [field]: {
        contains: search,
        mode: "insensitive",
      },
    })),
  };
}
