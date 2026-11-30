/**
 * Client record DETAIL — shapes of the CMS routes under
 * /api/portal/[adviceId]/client-records/[clientId]/** (see docs/12-CLIENTS.md §6).
 */
import type { ClientSource, ClientTag, ClientType } from "@/types/client.types";

/** GET {base} → { client } (raw row; no adviser/advice names). */
export type ClientDetail = {
  id: string;
  type: ClientType | string;
  source: ClientSource | string;
  adviserUserId: string;
  adviceId: string;
  name: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  /** "YYYY-MM-DDT00:00:00.000Z" */
  dateOfBirth: string | null;
  abn: string | null;
  addressLine1: string | null;
  addressTown: string | null;
  addressPostcode: string | null;
  state: string | null;
  archivedAt: string | null;
  partnerId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PartnerSummary = { id: string; name: string; email: string | null };

export type ClientTagsResponse = {
  tags: ClientTag[];
  availableTags: (ClientTag & { usageCount: number })[];
};

export type WorkflowMembership = {
  placementId: string;
  workflowId: string;
  workflowName: string;
  stageId: string;
  stageName: string;
  doneCount: number;
  totalCount: number;
  stageChecklist: { itemId: string; title: string; done: boolean; dueOn: string | null; assignedTo: { id: string; name: string } | null }[];
  personalChecklist: { id: string; title: string; done: boolean; dueOn: string | null; assignedTo: { id: string; name: string } | null }[];
  comments: { id: string; body: string; createdAt: string; authorName: string }[];
};

/** A workflow the user can add the client to (CMS listWorkflows; only the fields we use). */
export type WorkflowSummary = {
  id: string;
  name: string;
  description: string | null;
  stageCount: number;
  clientCount: number;
  stages: { id: string; name: string }[];
};

export type ClientWorkflowsResponse = {
  memberships: WorkflowMembership[];
  /** Empty when workflows are off for this user. */
  workflows: WorkflowSummary[];
  workflowsEnabled: boolean;
};

export type RevenueTx = {
  id: string;
  entity: string;
  productProvider: string | null;
  subproductName: string | null;
  feeType: "upfront" | "ongoing" | null;
  feeTypeName: string | null;
  datePaid: string;
  netAmount: string;
  accountName: string | null;
};

export type ClientRevenueResponse = {
  summary: {
    financialYearStart: string;
    upfrontNet: string;
    upfrontCount: number;
    ongoingNet: string;
    ongoingCount: number;
    totalNet: string;
  };
  transactions: { data: RevenueTx[]; total: number; page: number; pageSize: number; totalPages: number };
};

/** Fact find JSON — sections keyed by name; values are plain objects (rendered generically). */
export type ClientFactFind = Record<string, unknown>;

export type ClientFile = {
  id: string;
  fileName: string;
  fileUrl: string;
  bucketKey: string;
  contentType: string;
  fileSizeBytes: number;
  createdAt: string;
  uploadedBy: { id: string; name: string } | null;
};

export type ClientNote = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string } | null;
};

/** GET {base}/annual-consent — CMS lib/clients/annual-consent.ts listClientAnnualConsents + the route's `workflows`. */
export type ConsentEvent = {
  id: string;
  kind: "setup" | "received" | "not_renewed" | "not_required";
  dueOn: string;
  note: string | null;
  createdAt: string;
  file: { id: string; fileName: string; fileUrl: string } | null;
  recordedBy: { id: string; name: string } | null;
};

/** One named arrangement (CMS since 2026-10-16: a client can have several). */
export type ConsentArrangement = {
  id: string;
  name: string;
  status: "active" | "cancelled";
  nextDueOn: string;
  daysUntil: number;
  /** Newest first. */
  events: ConsentEvent[];
};

export type AnnualConsentResponse = {
  /** Active first, then by due date, then name. */
  arrangements: ConsentArrangement[];
  review: {
    interval: "six_months" | "twelve_months";
    nextReviewOn: string;
    leadDays: number;
    addToWorkflow: boolean;
    workflowId: string | null;
    stageId: string | null;
    updatedAt: string;
    updatedBy: { id: string; name: string } | null;
  } | null;
  /** The client adviser's workflows in this org, for "add a card to a workflow". */
  workflows: { id: string; name: string; stages: { id: string; name: string }[] }[];
};

export type ClientActivity = {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
  actor: { id: string; name: string } | null;
};
