/**
 * ID check — the web's "ID Verification" (CMS VerificationClient + VerificationRun).
 * Shapes from app/api/portal/[adviceId]/verification/** (CMS lib/portal-clients/
 * list-verification-clients.ts, serialize-verification-run.ts, lib/onfido/verification-outcomes.ts).
 *
 * A verification "client" is its own record keyed by (adviser, org, email). It is NOT linked to a
 * client record by id, so the app finds it by the client record's email. docs/17-ID-CHECK.md.
 */

/** Adviser-facing status (CMS adviserFacingStatus). */
export type IdCheckStatus = "verified" | "in_progress" | "failed" | "pending";

export type IdCheckState = "clear" | "consider" | "pending" | "missing" | "error";

/** GET …/verification list row. */
export type IdCheckListItem = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  status: IdCheckStatus;
  identityVerified: boolean;
  identityVerifiedAt: string | null;
  watchlist: IdCheckState;
  reportUpdated: boolean;
  latestRequestedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type IdCheckListResponse = {
  clients: IdCheckListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

/** Document / face / watchlist outcome (CMS CheckResultItem). */
export type IdCheckResult = {
  key: "document" | "face" | "watchlist";
  label: string;
  state: IdCheckState;
  stateLabel: string;
  detail: string;
  issues: string[];
  href?: string | null;
};

/** One send of the link (CMS PortalVerificationRunRecord). `status` is the raw run status. */
export type IdCheckRun = {
  id: string;
  /** awaiting_input · processing · approved · declined · error · abandoned · review */
  status: string;
  requestedAt: string;
  completedAt: string | null;
  linkOpenedAt: string | null;
  linkOpenedAtClientIp: string | null;
  preVerificationSubmittedAt: string | null;
  preVerificationSummary: { label: string; value: string; highlight: boolean }[] | null;
  smsSentAt: string | null;
  linkUrl: string | null;
};

/** GET …/verification/[id] → { client }. No document numbers or images (those are PDFs). */
export type IdCheckDetail = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string | null;
  status: IdCheckStatus;
  identityVerified: boolean;
  identityVerifiedAt: string | null;
  createdAt: string;
  hasLivenessVideo: boolean;
  checks: IdCheckResult[];
  reportUpdated: boolean;
  advice: { id: string; name: string };
  runs: IdCheckRun[];
};

/** POST …/verification (new) and …/[id]/resend. */
export type IdCheckSendResult = {
  ok: true;
  clientId: string;
  runId: string;
  status: string;
  smsSent: boolean;
  linkUrl: string;
};

export type IdCheckContact = { firstName: string; lastName: string; email: string; phone: string };
