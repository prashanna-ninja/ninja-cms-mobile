import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, apiFetch } from "@/lib/api-client";
import { qk } from "@/lib/query-keys";
import {
  DEFAULT_REVENUE_FILTERS,
  type MappedFilter,
  type PickableClient,
  type RevenueAccountGroupsResponse,
  type RevenueFilters,
  type RevenueStats,
  type RevenueTransactionsResponse,
} from "@/types/revenue.types";

/**
 * My Revenue — web /portal/[adviceId]/my-revenue (+ /map-client). The routes live under
 * `/api/my-revenue/*` and are scoped by the server to the signed-in user's own revenue
 * (resolveMyRevenueAccess: admin/orgadmin, or an adviser with `revenueVisibilityEnabled`;
 * everyone else → 403). Since CMS #135/#159 (Nov 2026) **`adviceId` is required** (query
 * string, or the body for bulk-assign-client): without it every route is 403. The org must
 * also have Revenue switched on (`Advice.revenueVisibilityEnabled`) and a licensee entity.
 */

const json = (body: unknown) => ({ body: JSON.stringify(body) });
const noRetryOn4xx = (count: number, err: unknown) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 1;

const PAGE_SIZE = 25;

function filterParams(adviceId: string, f: RevenueFilters) {
  const p = new URLSearchParams({ adviceId });
  if (f.search.trim()) p.set("search", f.search.trim());
  if (f.entity) p.set("entity", f.entity);
  if (f.datePaidFrom) p.set("datePaidFrom", f.datePaidFrom);
  if (f.datePaidTo) p.set("datePaidTo", f.datePaidTo);
  return p;
}

/** Totals for the current filters (sort doesn't change them, so it's left out of the key). */
export function useRevenueStats(adviceId: string | undefined, filters: RevenueFilters) {
  const { sortBy: _sort, ...rest } = filters;
  return useQuery({
    queryKey: qk.revenueStats(adviceId ?? "", rest),
    queryFn: () => apiFetch<RevenueStats>(`/api/my-revenue/stats?${filterParams(adviceId!, filters).toString()}`),
    enabled: !!adviceId,
    placeholderData: keepPreviousData,
    retry: noRetryOn4xx,
  });
}

/** Transactions, newest first by default, pages of 25 as you scroll. */
export function useRevenueTransactions(adviceId: string | undefined, filters: RevenueFilters) {
  return useInfiniteQuery({
    queryKey: qk.revenueTransactions(adviceId ?? "", filters),
    queryFn: ({ pageParam }) => {
      const p = filterParams(adviceId!, filters);
      if (filters.sortBy) p.set("sortBy", filters.sortBy);
      p.set("page", String(pageParam));
      p.set("pageSize", String(PAGE_SIZE));
      return apiFetch<RevenueTransactionsResponse>(`/api/my-revenue/transactions?${p.toString()}`);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled: !!adviceId,
    retry: noRetryOn4xx,
  });
}

/**
 * Can this user see Revenue? Asks the server (the unfiltered stats — the same query the
 * screen shows first, so opening the tab is instant): true → show, false → 403 hide,
 * undefined → still checking. Other errors count as "show" so the screen can explain.
 */
export function useRevenueAccess(adviceId: string | undefined): boolean | undefined {
  const q = useRevenueStats(adviceId, DEFAULT_REVENUE_FILTERS);
  if (q.isError) return !(q.error instanceof ApiError && q.error.status === 403);
  return q.data ? true : undefined;
}

/** Map Clients — one row per revenue account; unmapped first, then by net (server order). */
export function useRevenueAccounts(adviceId: string | undefined, mapped: MappedFilter, search: string) {
  return useInfiniteQuery({
    queryKey: qk.revenueAccounts(adviceId ?? "", { mapped, search }),
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams({ adviceId: adviceId!, page: String(pageParam), pageSize: String(PAGE_SIZE) });
      if (search) p.set("search", search);
      if (mapped !== "all") p.set("mapped", mapped);
      return apiFetch<RevenueAccountGroupsResponse>(`/api/my-revenue/account-groups?${p.toString()}`);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
    enabled: !!adviceId,
    retry: noRetryOn4xx,
  });
}

/** Your own clients for the picker (server caps at 20; `search` narrows on the server). */
export function useRevenueClients(adviceId: string | undefined, search: string, enabled: boolean) {
  return useQuery({
    queryKey: qk.revenueClients(adviceId ?? "", search),
    queryFn: async () => {
      const p = new URLSearchParams({ adviceId: adviceId!, pageSize: "20" });
      if (search) p.set("search", search);
      const res = await apiFetch<{ data: PickableClient[] }>(`/api/my-revenue/clients?${p.toString()}`);
      return res.data;
    },
    enabled: enabled && !!adviceId,
    placeholderData: keepPreviousData,
    retry: noRetryOn4xx,
  });
}

/**
 * CMS lib/clients/revenue-mapping.ts: an account = productProvider + accountNumber (case-insensitive; a null
 * provider only matches rows without one). No account number → `transactionId` maps that one row.
 */
type MapBody = { productProvider: string | null; accountNumber: string | null; transactionId: string | null; clientId: string | null };

/**
 * Map (clientId) or unmap (null) every transaction of one account. Mapping an already-mapped account to
 * another client moves it in one call (the server also remembers it for future imports).
 *
 * Refreshes everything revenue-related, plus the client pages' Revenue + Activity sections.
 */
export function useMapRevenueAccount(adviceId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: MapBody) =>
      apiFetch<{ count: number }>("/api/my-revenue/bulk-assign-client", { method: "POST", ...json({ ...body, adviceId }) }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: qk.revenue() }),
        queryClient.invalidateQueries({
          predicate: (q) => q.queryKey[0] === "client" && (q.queryKey[2] === "revenue" || q.queryKey[2] === "activity"),
        }),
      ]),
  });
}
