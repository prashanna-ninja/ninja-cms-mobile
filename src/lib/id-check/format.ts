import type { IdCheckState, IdCheckStatus } from "@/types/id-check.types";

/** CMS lib/sms/au-mobile.ts normaliseAuMobile: "0412 345 678" / "+61 412…" → "61412345678", else null. */
export function normaliseAuMobile(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("614") && digits.length === 11) return digits;
  if (digits.startsWith("04") && digits.length === 10) return `61${digits.slice(1)}`;
  if (digits.startsWith("4") && digits.length === 9) return `61${digits}`;
  if (digits.startsWith("00614") && digits.length === 13) return digits.slice(2);
  return null;
}

/** "61412345678" → "0412 345 678" (CMS formatAuMobileDisplay); anything else is shown as typed. */
export function formatAuMobile(raw: string | null | undefined): string {
  if (!raw) return "";
  const n = normaliseAuMobile(raw);
  return n ? `0${n.slice(2, 5)} ${n.slice(5, 8)} ${n.slice(8)}` : raw.trim();
}

/** The client record's name split for the form (records may only have `name`). */
export function splitName(name: string, first?: string | null, last?: string | null) {
  if (first?.trim() || last?.trim()) return { firstName: first?.trim() ?? "", lastName: last?.trim() ?? "" };
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return { firstName: parts[0] ?? "", lastName: "" };
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1] };
}

/** Run status → adviser label (CMS verificationRunFacingLabel). */
export function runStatus(status: string): IdCheckStatus {
  if (status === "approved") return "verified";
  if (status === "awaiting_input" || status === "processing") return "in_progress";
  if (status === "declined" || status === "error" || status === "abandoned" || status === "review") return "failed";
  return "pending";
}

/** Status colours (web badges: emerald / org tint / red / slate). `org` = the in-progress tint. */
export function statusTone(status: IdCheckStatus, org: { base: string; text: string; soft: string }) {
  switch (status) {
    case "verified":
      return { label: "Verified", bg: "#ECFDF5", fg: "#047857", ring: "#A7F3D0" };
    case "in_progress":
      return { label: "In progress", bg: org.soft, fg: org.text, ring: `${org.base}40` };
    case "failed":
      return { label: "Not verified", bg: "#FEF2F2", fg: "#B91C1C", ring: "#FECACA" };
    default:
      return { label: "Pending", bg: "#F4F7FC", fg: "#7089B8", ring: "#E3EAF5" };
  }
}

/** Check result chip colours (web CheckResults). */
export function checkTone(state: IdCheckState) {
  switch (state) {
    case "clear":
      return { bg: "#ECFDF5", fg: "#047857", ring: "#A7F3D0" };
    case "consider":
      return { bg: "#FFFBEB", fg: "#92400E", ring: "#FDE68A" };
    case "pending":
      return { bg: "#F0F9FF", fg: "#0369A1", ring: "#BAE6FD" };
    case "error":
      return { bg: "#FEF2F2", fg: "#B91C1C", ring: "#FECACA" };
    default:
      return { bg: "#F4F7FC", fg: "#7089B8", ring: "#E3EAF5" };
  }
}

/** Full pre-check question for a summary label (CMS PRE_VERIFICATION_QUESTIONS). */
export const PRE_CHECK_QUESTIONS: Record<string, string> = {
  "Overseas tax / financial interests":
    "Are you a tax resident of any country other than Australia, or do you have any financial interests, assets, bank accounts, businesses, or regular dealings in another country?",
  "Source of wealth / funds":
    "What is the primary source of your wealth and the funds you will use for your investments or financial advice? Select all that apply.",
  "Politically Exposed Person": "Are you, a close family member, or a close associate a Politically Exposed Person?",
};
