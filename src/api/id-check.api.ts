import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, apiFetch } from "@/lib/api-client";
import { qk } from "@/lib/query-keys";
import type { IdCheckContact, IdCheckDetail, IdCheckListResponse, IdCheckSendResult, IdCheckStatus } from "@/types/id-check.types";

/**
 * ID check — the web's ID Verification (/portal/[adviceId]/verification). Every route runs CMS
 * getAdviserVerificationAccess: the org's "ID verification" module must be on and the adviser (or
 * their linked staff) must have ID Verification switched on in Manage Members; otherwise 403.
 * Staff act for their managing adviser. docs/17-ID-CHECK.md.
 */
const base = (adviceId: string) => `/api/portal/${encodeURIComponent(adviceId)}/verification`;
const one = (adviceId: string, verificationClientId: string) => `${base(adviceId)}/${encodeURIComponent(verificationClientId)}`;
const json = (body: unknown) => ({ body: JSON.stringify(body) });

const noRetryOn4xx = (count: number, err: unknown) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 1;

/** Can this user request ID checks in this org? Ask the list; 403 = no (the section is hidden). */
export function useIdCheckAccess(adviceId: string | undefined): boolean | undefined {
  const probe = useQuery({
    queryKey: qk.idCheckAccess(adviceId ?? ""),
    queryFn: () => apiFetch<IdCheckListResponse>(`${base(adviceId!)}?pageSize=10`).then(() => true),
    enabled: !!adviceId,
    retry: noRetryOn4xx,
    staleTime: 5 * 60_000,
  });
  if (probe.error instanceof ApiError && probe.error.status === 403) return false;
  if (probe.isError) return false;
  return probe.data;
}

export type IdCheckListFilters = { search: string; status: IdCheckStatus | "all" };

/** The ID Verification list (web PortalVerificationClientsPage): newest request first, 20 a page. */
export function useIdCheckList(adviceId: string | undefined, filters: IdCheckListFilters) {
  return useInfiniteQuery({
    queryKey: qk.idCheckList(adviceId ?? "", filters),
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ page: String(pageParam), pageSize: "20", sort: "newest", status: filters.status });
      if (filters.search) params.set("q", filters.search);
      return apiFetch<IdCheckListResponse>(`${base(adviceId!)}?${params.toString()}`);
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled: !!adviceId,
    retry: noRetryOn4xx,
  });
}

/**
 * The ID check person for a client record. Verification clients are keyed by email (no link to the
 * client record), so search by the email and keep the exact (case-insensitive) match. `null` = none yet.
 */
export function useIdCheckLookup(adviceId: string | undefined, email: string | null | undefined) {
  const key = (email ?? "").trim().toLowerCase();
  return useQuery({
    queryKey: qk.idCheckLookup(adviceId ?? "", key),
    queryFn: async () => {
      const res = await apiFetch<IdCheckListResponse>(`${base(adviceId!)}?q=${encodeURIComponent(key)}&pageSize=10`);
      return res.clients.find((c) => c.email.trim().toLowerCase() === key) ?? null;
    },
    enabled: !!adviceId && !!key,
    retry: noRetryOn4xx,
  });
}

/**
 * The generic link (web GenericVerificationLinkPanel): one reusable link for emails; the client enters their own
 * details and confirms an SMS code. The CMS creates it on the first ask. 403 = not offered.
 */
export function useIdCheckIntakeLink(adviceId: string | undefined) {
  return useQuery({
    queryKey: qk.idCheckIntakeLink(adviceId ?? ""),
    queryFn: () => apiFetch<{ linkUrl: string }>(`${base(adviceId!)}/intake-link`).then((r) => r.linkUrl),
    enabled: !!adviceId,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

/** Status, check results and every request. Polls while a check is still running (web: every 4 s). */
export function useIdCheckDetail(adviceId: string | undefined, verificationClientId: string | undefined) {
  return useQuery({
    queryKey: qk.idCheck(adviceId ?? "", verificationClientId ?? ""),
    queryFn: () => apiFetch<{ client: IdCheckDetail }>(one(adviceId!, verificationClientId!)).then((r) => r.client),
    enabled: !!adviceId && !!verificationClientId,
    retry: noRetryOn4xx,
    refetchInterval: (query) => (query.state.data?.checks?.some((c) => c.state === "pending") ? 4000 : false),
  });
}

function useInvalidateIdChecks(adviceId: string | undefined) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: qk.idChecks(adviceId ?? "") });
}

/**
 * Send an ID check. New person → POST …/verification (409 when one is already in progress for that
 * email — then use resend). Existing → POST …/[id]/resend, which replaces an in-progress request.
 * `sendSms: false` only creates the link, for the adviser to share themselves.
 */
export function useSendIdCheck(adviceId: string | undefined) {
  const invalidate = useInvalidateIdChecks(adviceId);
  return useMutation({
    mutationFn: ({ verificationClientId, sendSms, ...contact }: IdCheckContact & { sendSms: boolean; verificationClientId?: string }) =>
      verificationClientId
        ? apiFetch<IdCheckSendResult>(`${one(adviceId!, verificationClientId)}/resend`, { method: "POST", ...json({ ...contact, sendSms }) })
        : apiFetch<IdCheckSendResult>(base(adviceId!), { method: "POST", ...json({ ...contact, sendSms }) }),
    onSuccess: () => void invalidate(),
  });
}

/** PATCH …/[id] — fix a mistyped name, email or mobile without sending a new link. */
export function useUpdateIdCheckContact(adviceId: string | undefined, verificationClientId: string) {
  const invalidate = useInvalidateIdChecks(adviceId);
  return useMutation({
    mutationFn: (contact: IdCheckContact) => apiFetch(one(adviceId!, verificationClientId), { method: "PATCH", ...json(contact) }),
    onSuccess: () => void invalidate(),
  });
}

/** POST …/[id]/runs/[runId]/revoke — the link stops working; history is kept. */
export function useRevokeIdCheckRun(adviceId: string | undefined, verificationClientId: string) {
  const invalidate = useInvalidateIdChecks(adviceId);
  return useMutation({
    mutationFn: (runId: string) =>
      apiFetch(`${one(adviceId!, verificationClientId)}/runs/${encodeURIComponent(runId)}/revoke`, { method: "POST" }),
    onSuccess: () => void invalidate(),
  });
}
