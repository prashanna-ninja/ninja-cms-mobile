/**
 * Query key factory — the ONLY place query keys are defined.
 * Screens/hooks call e.g. `qk.me()`; invalidation uses the same helpers,
 * so a typo can never leave stale data behind.
 *
 * Add a section per domain as screens are built (dashboard, portal, notices, …).
 */
export const qk = {
  session: () => ["session"] as const,
  me: () => ["me"] as const,
  /** GET /api/advice/my — orgs (Advice) for the signed-in user. */
  myOrgs: () => ["advice", "my"] as const,
  /** GET /api/notices?adviceId= — an org's notices (list, no content). */
  notices: (adviceId: string) => ["notices", adviceId] as const,
  /** GET /api/notices/[id] — one notice with content. */
  notice: (id: string) => ["notice", id] as const,
  /** GET /api/portal/[adviceId]/client-records (infinite, per filter set). */
  clientRecords: (adviceId: string, filters: object) => ["client-records", adviceId, filters] as const,
  /** Whether the user can use Client Records in this org (403 → no). */
  clientRecordsAccess: (adviceId: string) => ["client-records-access", adviceId] as const,
  /** GET …/client-records/[clientId] — one client. */
  client: (adviceId: string, clientId: string) => ["client", adviceId, clientId] as const,
  /** A client sub-section (partner, tags, workflows, revenue, fact-find, files, notes, annual-consent, activity). */
  clientSection: (clientId: string, section: string, ...rest: string[]) => ["client", clientId, section, ...rest] as const,
  /** GET …/workflows — your boards + boards shared with you. Also the Workflows-tab access probe (403 → hidden). */
  workflows: (adviceId: string) => ["workflows", adviceId] as const,
  /** GET …/workflows/{workflowId} — one board (stages + client cards). */
  workflowBoard: (adviceId: string, workflowId: string) => ["workflow", adviceId, workflowId] as const,
  /** GET …/workflows/{workflowId}/clients/{placementId} — one client on a board. */
  placement: (workflowId: string, placementId: string) => ["workflow", "placement", workflowId, placementId] as const,
  /** GET …/workflows/templates — licensee templates shared with this org. */
  workflowTemplates: (adviceId: string) => ["workflows", adviceId, "templates"] as const,
  /** GET …/workflows/templates/search?q= — licensee + adviser templates (≥ 2 chars). */
  workflowTemplateSearch: (adviceId: string, q: string) => ["workflows", adviceId, "templates", "search", q] as const,
  /** GET …/workflows/available-clients?workflowId= — your clients not yet on the board. */
  availableClients: (workflowId: string) => ["workflow", "available-clients", workflowId] as const,
  /** Everything under /api/my-revenue — the user's own revenue, scoped by ?adviceId= since CMS #135. Prefix for invalidation. */
  revenue: () => ["my-revenue"] as const,
  /** GET /api/my-revenue/stats (per filter set). The unfiltered one is also the Revenue-tab access probe. */
  revenueStats: (adviceId: string, filters: object) => ["my-revenue", adviceId, "stats", filters] as const,
  /** GET /api/my-revenue/transactions (infinite, per filter set). */
  revenueTransactions: (adviceId: string, filters: object) => ["my-revenue", adviceId, "transactions", filters] as const,
  /** GET /api/my-revenue/account-groups (infinite, per mapped filter + search). */
  revenueAccounts: (adviceId: string, filters: object) => ["my-revenue", adviceId, "accounts", filters] as const,
  /** GET /api/my-revenue/clients?search= — your clients for the map-to-client picker. */
  revenueClients: (adviceId: string, search: string) => ["my-revenue", adviceId, "clients", search] as const,

  /* ID check (web "ID Verification") — all under "id-check" so one prefix refreshes them. */
  /** Every ID check key for an org. */
  idChecks: (adviceId: string) => ["id-check", adviceId] as const,
  /** GET /api/portal/[adviceId]/verification?pageSize=10 — access probe (403 = no ID checks). */
  idCheckAccess: (adviceId: string) => ["id-check", adviceId, "access"] as const,
  /** GET …/verification?q&status&page (infinite) — the ID Verification list. */
  idCheckList: (adviceId: string, filters: object) => ["id-check", adviceId, "list", filters] as const,
  /** GET …/verification/intake-link — the org's reusable generic link (created on first ask). */
  idCheckIntakeLink: (adviceId: string) => ["id-check", adviceId, "intake-link"] as const,
  /** GET …/verification?q=<email> — the ID check person for a client record's email. */
  idCheckLookup: (adviceId: string, email: string) => ["id-check", adviceId, "lookup", email] as const,
  /** GET …/verification/[verificationClientId] — status, checks, request history. */
  idCheck: (adviceId: string, verificationClientId: string) => ["id-check", adviceId, "detail", verificationClientId] as const,
};
