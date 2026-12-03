import { router } from "expo-router";
import * as React from "react";
import { Alert, Platform, Pressable, Share, Text, View } from "react-native";

import { useIdCheckDetail, useIdCheckLookup, useRevokeIdCheckRun } from "@/api/id-check.api";
import { IdCheckSheet, LinkBlock, type IdCheckSheetMode } from "@/components/client-detail/id-check-sheet";
import { C, Card, ErrorNote, F, Loading, PillButton, errorMessage, text } from "@/components/client-detail/ui";
import { formatCalendarDate, formatDateTime } from "@/lib/format";
import { PRE_CHECK_QUESTIONS, checkTone, formatAuMobile, runStatus, splitName, statusTone } from "@/lib/id-check/format";
import { shareIdCheckPdf, type IdCheckPdfKind } from "@/lib/id-check/pdf";
import {
  BadgeCheck,
  Bell,
  ChevronDown,
  CircleCheck,
  CircleMinus,
  CircleX,
  Clock,
  Download,
  ListChecks,
  Mail,
  Pencil,
  Phone,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  X,
} from "@/lib/icons";
import { useOrgTheme } from "@/providers/org-theme-provider";
import type { ClientDetail } from "@/types/client-detail.types";
import type { IdCheckContact, IdCheckDetail, IdCheckResult, IdCheckRun, IdCheckStatus } from "@/types/id-check.types";

type IconComponent = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const STATUS_ICON: Record<IdCheckStatus, IconComponent> = {
  verified: BadgeCheck,
  in_progress: Clock,
  failed: ShieldAlert,
  pending: ShieldCheck,
};

/**
 * ID check on a client record — the web's ID Verification detail (/portal/[adviceId]/verification/[id])
 * brought into the client page. The verification person is found by the record's email.
 * Status card + actions (Send again · Download report · Download ID · Edit details), check results,
 * and every request with its timeline, link and pre-check answers. docs/17-ID-CHECK.md.
 */
export function IdCheckSection({ adviceId, client }: { adviceId: string; client: ClientDetail }) {
  const lookup = useIdCheckLookup(adviceId, client.email);
  const [sheet, setSheet] = React.useState<{ mode: IdCheckSheetMode; initial: IdCheckContact; id?: string } | null>(null);

  const fromRecord = (): IdCheckContact => ({
    ...splitName(client.name, client.firstName, client.lastName),
    email: client.email ?? "",
    phone: formatAuMobile(client.phone),
  });

  let body: React.ReactNode;
  if (!client.email) {
    body = (
      <StartCard
        title="Add an email first"
        message="ID checks are matched to a client by email. Add this client's email (and mobile) to the record, then request the check here."
        action={<PillButton label="Edit client" icon={Pencil} onPress={() => router.push({ pathname: "/clients/edit", params: { id: client.id } })} />}
      />
    );
  } else if (lookup.isPending) {
    body = <Loading />;
  } else if (lookup.isError) {
    body = <ErrorNote message={errorMessage(lookup.error)} onRetry={() => void lookup.refetch()} />;
  } else if (!lookup.data) {
    body = (
      <StartCard
        title="No ID check yet"
        message={`Send ${splitName(client.name, client.firstName, client.lastName).firstName || "your client"} a secure link to verify their identity with photo ID and a selfie. Each step shows up here as they go.`}
        action={<RequestButton onPress={() => setSheet({ mode: "request", initial: fromRecord() })} />}
      />
    );
  } else {
    body = <IdCheckDetailView adviceId={adviceId} verificationClientId={lookup.data.id} onOpenSheet={setSheet} />;
  }

  return (
    <View style={{ gap: 12 }}>
      {body}
      {sheet ? (
        <IdCheckSheet adviceId={adviceId} mode={sheet.mode} verificationClientId={sheet.id} initial={sheet.initial} onClose={() => setSheet(null)} />
      ) : null}
    </View>
  );
}

/* ------------------------------ empty / start ------------------------------ */

function StartCard({ title, message, action }: { title: string; message: string; action: React.ReactNode }) {
  const { theme } = useOrgTheme();
  return (
    <View style={{ backgroundColor: "#FFFFFF", borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 20, alignItems: "center", gap: 10 }}>
      <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: theme.soft, alignItems: "center", justifyContent: "center" }}>
        <ShieldCheck size={26} color={theme.text} strokeWidth={1.8} />
      </View>
      <Text style={{ fontFamily: F.bold, fontSize: 17, color: C.ink, textAlign: "center" }}>{title}</Text>
      <Text style={{ fontFamily: F.regular, fontSize: 14, lineHeight: 20, color: "#5B6B8C", textAlign: "center" }}>{message}</Text>
      <View style={{ marginTop: 4 }}>{action}</View>
    </View>
  );
}

function RequestButton({ onPress }: { onPress: () => void }) {
  const { theme } = useOrgTheme();
  return <PillButton label="Request ID check" icon={Send} filled color={theme.base} onPress={onPress} />;
}

/* ------------------------------ detail ------------------------------ */

/** Status card, check results and requests for one ID check person (also the ID Verification detail screen). */
export function IdCheckDetailView({
  adviceId,
  verificationClientId,
  onOpenSheet,
}: {
  adviceId: string;
  verificationClientId: string;
  onOpenSheet: (s: { mode: IdCheckSheetMode; initial: IdCheckContact; id?: string }) => void;
}) {
  const detail = useIdCheckDetail(adviceId, verificationClientId);
  const [downloading, setDownloading] = React.useState<IdCheckPdfKind | null>(null);

  if (detail.isPending) return <Loading />;
  if (detail.isError) return <ErrorNote message={errorMessage(detail.error)} onRetry={() => void detail.refetch()} />;

  const d = detail.data;
  const person = `${d.firstName} ${d.lastName}`.trim();
  const approvedRun = d.runs.find((r) => r.status === "approved") ?? null;
  const verified = d.identityVerified || !!approvedRun;
  const status: IdCheckStatus = verified ? "verified" : d.status;
  const contact: IdCheckContact = { firstName: d.firstName, lastName: d.lastName, email: d.email, phone: formatAuMobile(d.phone) };

  const download = async (kind: IdCheckPdfKind) => {
    if (downloading) return;
    setDownloading(kind);
    try {
      await shareIdCheckPdf(adviceId, d.id, kind, person);
      if (kind === "report" && d.reportUpdated) void detail.refetch(); // the server marks the updated report as seen
    } catch (e) {
      Alert.alert(kind === "report" ? "Couldn’t download report" : "Couldn’t download ID", errorMessage(e));
    } finally {
      setDownloading(null);
    }
  };

  return (
    <>
      <StatusCard detail={d} status={status} verifiedAt={d.identityVerifiedAt ?? approvedRun?.completedAt ?? null}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <SendAgainButton onPress={() => onOpenSheet({ mode: "resend", initial: contact, id: d.id })} />
          {approvedRun ? (
            <PillButton
              label={downloading === "report" ? "Preparing…" : "Report"}
              icon={Download}
              onPress={() => void download("report")}
              disabled={!!downloading}
            />
          ) : null}
          {verified ? (
            <PillButton label={downloading === "id" ? "Preparing…" : "ID document"} icon={Download} onPress={() => void download("id")} disabled={!!downloading} />
          ) : null}
          <PillButton label="Edit details" icon={Pencil} onPress={() => onOpenSheet({ mode: "edit", initial: contact, id: d.id })} />
        </View>
      </StatusCard>

      {d.reportUpdated ? (
        <View style={{ flexDirection: "row", gap: 10, borderRadius: 16, borderWidth: 1, borderColor: "#FDE68A", backgroundColor: "#FFFBEB", padding: 14 }}>
          <Bell size={16} color="#92400E" strokeWidth={2} style={{ marginTop: 2 }} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontFamily: F.semibold, fontSize: 14, color: "#78350F" }}>This report has been updated</Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: "#92400E" }}>
              Watchlist AML is now included. Download the new report and save it on the client file. It replaces any copy you already have.
            </Text>
          </View>
        </View>
      ) : null}

      {d.checks.length ? <ChecksCard checks={d.checks} /> : null}

      <RequestsCard adviceId={adviceId} verificationClientId={d.id} runs={d.runs} />

      <Text style={[text.meta, { paddingHorizontal: 4, lineHeight: 17 }]}>
        {`Added ${formatDateTime(d.createdAt)} · Verified identity document data is read-only.`}
      </Text>
    </>
  );
}

function SendAgainButton({ onPress }: { onPress: () => void }) {
  const { theme } = useOrgTheme();
  return <PillButton label="Send again" icon={Send} filled color={theme.base} onPress={onPress} />;
}

/** Status band + big status, one line of context, contact chips, then the actions. */
function StatusCard({
  detail,
  status,
  verifiedAt,
  children,
}: {
  detail: IdCheckDetail;
  status: IdCheckStatus;
  verifiedAt: string | null;
  children: React.ReactNode;
}) {
  const { theme } = useOrgTheme();
  const tone = statusTone(status, theme);
  const Icon = STATUS_ICON[status];
  const latest = detail.runs[0];

  const context =
    status === "verified"
      ? verifiedAt
        ? `Identity verified ${formatDateTime(verifiedAt)}`
        : "Identity verified"
      : status === "in_progress" && latest
        ? latest.preVerificationSubmittedAt
          ? `Pre-check done ${formatDateTime(latest.preVerificationSubmittedAt)} · waiting on ID and selfie`
          : latest.linkOpenedAt
            ? `Link opened ${formatDateTime(latest.linkOpenedAt)}`
            : `Link sent ${formatDateTime(latest.requestedAt)} · not opened yet`
        : status === "failed" && latest
          ? `Last request ${formatDateTime(latest.requestedAt)} didn’t verify. Send again to retry.`
          : "No request sent yet.";

  return (
    <View style={{ backgroundColor: "#FFFFFF", borderRadius: 18, borderWidth: 1, borderColor: C.border, overflow: "hidden" }}>
      <View style={{ height: 4, backgroundColor: tone.fg, opacity: status === "pending" ? 0.35 : 0.9 }} />
      <View style={{ padding: 16, gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: tone.bg, borderWidth: 1, borderColor: tone.ring, alignItems: "center", justifyContent: "center" }}>
            <Icon size={22} color={tone.fg} strokeWidth={2} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: F.medium, fontSize: 11.5, letterSpacing: 0.6, color: C.faint, textTransform: "uppercase" }}>ID check</Text>
            <Text style={{ fontFamily: F.bold, fontSize: 20, color: tone.fg }}>{tone.label}</Text>
          </View>
        </View>
        <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: "#4B5A78" }}>{context}</Text>

        <View style={{ borderRadius: 14, backgroundColor: "#F7F9FC", paddingHorizontal: 12 }}>
          <ContactLine icon={Mail} label="Email" value={detail.email} />
          <ContactLine icon={Phone} label="Mobile" value={formatAuMobile(detail.phone)} />
          <ContactLine icon={ShieldCheck} label="Date of birth" value={detail.dateOfBirth ? formatCalendarDate(detail.dateOfBirth) : "—"} last />
        </View>

        {children}
      </View>
    </View>
  );
}

function ContactLine({ icon: Icon, label, value, last }: { icon: IconComponent; label: string; value: string; last?: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: "#E9EEF6" }}>
      <Icon size={14} color="#7089B8" strokeWidth={2} />
      <Text style={{ fontFamily: F.medium, fontSize: 12.5, color: C.muted, width: 92 }}>{label}</Text>
      <Text style={{ flex: 1, fontFamily: F.medium, fontSize: 14, color: C.ink, textAlign: "right" }} numberOfLines={1}>
        {value || "—"}
      </Text>
    </View>
  );
}

/* ------------------------------ check results ------------------------------ */

const CHECK_ICON: Record<IdCheckResult["state"], IconComponent> = {
  clear: CircleCheck,
  consider: ShieldAlert,
  pending: Clock,
  error: CircleX,
  missing: CircleMinus,
};

function ChecksCard({ checks }: { checks: IdCheckResult[] }) {
  return (
    <Card icon={ListChecks} iconBg="#ECFDF5" iconFg="#047857" title="Check results">
      <Text style={[text.meta, { marginBottom: 6, lineHeight: 17 }]}>
        What passed, and what still needs a look. Identity approval and the watchlist result are separate.
      </Text>
      {checks.map((c, i) => {
        const tone = checkTone(c.state);
        const Icon = CHECK_ICON[c.state];
        return (
          <View key={c.key} style={{ paddingVertical: 11, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: C.hairline, gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: F.semibold, fontSize: 14.5, color: C.ink }}>{c.label}</Text>
                {c.detail ? <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: C.muted }}>{c.detail}</Text> : null}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, borderWidth: 1, borderColor: tone.ring, backgroundColor: tone.bg, paddingHorizontal: 9, paddingVertical: 4 }}>
                <Icon size={12} color={tone.fg} strokeWidth={2.2} />
                <Text style={{ fontFamily: F.semibold, fontSize: 12, color: tone.fg }}>{c.stateLabel}</Text>
              </View>
            </View>
            {c.issues.map((issue) => (
              <View key={issue} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <ShieldAlert size={12} color="#B45309" strokeWidth={2} />
                <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: C.body }}>{issue}</Text>
              </View>
            ))}
          </View>
        );
      })}
    </Card>
  );
}

/* ------------------------------ requests ------------------------------ */

function RequestsCard({ adviceId, verificationClientId, runs }: { adviceId: string; verificationClientId: string; runs: IdCheckRun[] }) {
  const { theme } = useOrgTheme();
  return (
    <Card icon={Send} iconBg={theme.soft} iconFg={theme.text} title="Requests" padded={false}>
      {runs.length === 0 ? (
        <Text style={[text.meta, { paddingHorizontal: 16, paddingBottom: 14 }]}>No requests sent yet. Send again to start one.</Text>
      ) : (
        runs.map((run, i) => (
          <RunItem key={run.id} adviceId={adviceId} verificationClientId={verificationClientId} run={run} number={runs.length - i} defaultOpen={i === 0} />
        ))
      )}
    </Card>
  );
}

function RunItem({
  adviceId,
  verificationClientId,
  run,
  number,
  defaultOpen,
}: {
  adviceId: string;
  verificationClientId: string;
  run: IdCheckRun;
  number: number;
  defaultOpen: boolean;
}) {
  const { theme } = useOrgTheme();
  const [open, setOpen] = React.useState(defaultOpen);
  const revoke = useRevokeIdCheckRun(adviceId, verificationClientId);
  const status = runStatus(run.status);
  const tone = statusTone(status, theme);
  const live = status === "in_progress";

  const confirmRevoke = () =>
    Alert.alert("Revoke this request?", "The ID check link stops working. The client and request history are kept.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Revoke",
        style: "destructive",
        onPress: () => revoke.mutate(run.id, { onError: (e) => Alert.alert("Couldn’t revoke request", errorMessage(e)) }),
      },
    ]);

  const shareLink = () => {
    if (!run.linkUrl) return;
    void Share.share(Platform.OS === "ios" ? { url: run.linkUrl } : { message: run.linkUrl });
  };

  return (
    <View style={{ borderTopWidth: 1, borderTopColor: C.hairline }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Request ${number}, ${tone.label}`}
        onPress={() => setOpen((v) => !v)}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12 }}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ fontFamily: F.semibold, fontSize: 14.5, color: C.ink }}>{`Request #${number}`}</Text>
            <View style={{ borderRadius: 999, backgroundColor: tone.bg, borderWidth: 1, borderColor: tone.ring, paddingHorizontal: 7, paddingVertical: 1 }}>
              <Text style={{ fontFamily: F.semibold, fontSize: 11, color: tone.fg }}>{tone.label}</Text>
            </View>
          </View>
          <Text style={text.meta}>{`Requested ${formatDateTime(run.requestedAt)}`}</Text>
        </View>
        <ChevronDown size={16} color="#94A8CC" strokeWidth={2} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} />
      </Pressable>

      {open ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 16 }}>
          <Timeline run={run} />

          {live ? (
            <View style={{ gap: 10 }}>
              {run.linkUrl ? <LinkBlock url={run.linkUrl} /> : null}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {run.linkUrl ? <PillButton label="Share link" icon={Share2} color={theme.text} onPress={shareLink} /> : null}
                <PillButton label={revoke.isPending ? "Revoking…" : "Revoke"} icon={X} tone="danger" onPress={confirmRevoke} disabled={revoke.isPending} />
              </View>
            </View>
          ) : null}

          <PreCheck run={run} />
        </View>
      ) : null}
    </View>
  );
}

/** Link created → SMS sent → opened → pre-check → verified, dots in the org colour (web VerificationTimeline). */
function Timeline({ run }: { run: IdCheckRun }) {
  const { theme } = useOrgTheme();
  const steps: { label: string; at: string | null; empty?: string; note?: string }[] = [
    { label: "Link created", at: run.requestedAt },
    { label: "SMS sent", at: run.smsSentAt, empty: "Not sent" },
    { label: "Link opened", at: run.linkOpenedAt, note: run.linkOpenedAt && run.linkOpenedAtClientIp ? `From ${run.linkOpenedAtClientIp}` : undefined },
    { label: "Pre-check submitted", at: run.preVerificationSubmittedAt },
    { label: "Identity verified", at: run.status === "approved" ? run.completedAt : null },
  ];
  return (
    <View>
      {steps.map((s, i) => {
        const done = !!s.at;
        const last = i === steps.length - 1;
        return (
          <View key={s.label} style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ alignItems: "center", width: 16 }}>
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  marginTop: 3,
                  backgroundColor: done ? theme.base : "#FFFFFF",
                  borderWidth: done ? 0 : 2,
                  borderColor: "#D6E0F2",
                }}
              />
              {!last ? <View style={{ flex: 1, width: 2, marginVertical: 2, borderRadius: 1, backgroundColor: done ? theme.base : "#E8EFF8", opacity: done ? 0.3 : 1 }} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : 12, gap: 1 }}>
              <Text style={{ fontFamily: F.medium, fontSize: 13.5, color: done ? C.ink : "#94A8CC" }}>{s.label}</Text>
              <Text style={{ fontFamily: F.regular, fontSize: 12.5, color: C.muted }}>{s.at ? formatDateTime(s.at) : (s.empty ?? "Not yet")}</Text>
              {s.note ? <Text style={{ fontFamily: F.regular, fontSize: 11.5, color: "#94A8CC" }}>{s.note}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Declarations the client answered before the ID check (web PreVerificationSection). */
function PreCheck({ run }: { run: IdCheckRun }) {
  const rows = run.preVerificationSummary ?? [];
  if (rows.length === 0) {
    return (
      <View style={{ borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#DCE3EE", padding: 14, alignItems: "center", gap: 3 }}>
        <Text style={{ fontFamily: F.semibold, fontSize: 13.5, color: C.ink }}>Pre-check not completed yet</Text>
        <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: C.muted, textAlign: "center" }}>
          The client hasn’t answered the declaration questions on the link.
        </Text>
      </View>
    );
  }
  const flagged = rows.filter((r) => r.highlight).length;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text style={{ fontFamily: F.semibold, fontSize: 11.5, letterSpacing: 0.5, color: "#94A8CC", textTransform: "uppercase" }}>Pre-check answers</Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 2,
            backgroundColor: flagged ? "#FFFBEB" : "#ECFDF5",
            borderWidth: 1,
            borderColor: flagged ? "#FDE68A" : "#A7F3D0",
          }}
        >
          {flagged ? <ShieldAlert size={11} color="#92400E" strokeWidth={2.2} /> : <CircleCheck size={11} color="#047857" strokeWidth={2.2} />}
          <Text style={{ fontFamily: F.semibold, fontSize: 11, color: flagged ? "#92400E" : "#047857" }}>
            {flagged ? `${flagged} flagged` : "All clear"}
          </Text>
        </View>
      </View>
      {rows.map((r) => (
        <View
          key={r.label}
          style={{ borderRadius: 12, borderWidth: 1, borderColor: r.highlight ? "#FDE68A" : C.hairline, backgroundColor: r.highlight ? "#FFFBEB" : "#FFFFFF", padding: 12, gap: 6 }}
        >
          <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: C.muted }}>{PRE_CHECK_QUESTIONS[r.label] ?? r.label}</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {r.highlight ? <CircleX size={15} color="#B45309" strokeWidth={2} style={{ marginTop: 1 }} /> : <CircleCheck size={15} color="#059669" strokeWidth={2} style={{ marginTop: 1 }} />}
            <Text style={{ flex: 1, fontFamily: F.medium, fontSize: 13.5, lineHeight: 19, color: r.highlight ? "#78350F" : C.ink }}>{r.value}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}
