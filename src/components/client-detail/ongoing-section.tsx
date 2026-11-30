import * as React from "react";
import { Alert, Platform, Pressable, Text, TextInput, View } from "react-native";

import { useClientConsent, useConsentAction, useSaveReview } from "@/api/client-detail.api";
import { C, Card, ErrorNote, F, Loading, PillButton, text } from "@/components/client-detail/ui";
import { DateField } from "@/components/forms/date-field";
import { formatCalendarDate, formatDateTime } from "@/lib/format";
import { CalendarClock, Check, ChevronDown, ChevronRight, FileText, Plus, Repeat, Upload } from "@/lib/icons";
import { openUrl } from "@/lib/open-url";
import { pickDocument } from "@/lib/pick-document";
import { useOrgTheme } from "@/providers/org-theme-provider";
import type { ConsentArrangement } from "@/types/client-detail.types";

/** Web: "Overdue by N day(s)" / "Due today" / "Due tomorrow" / "Due in N days". */
function dueLabel(daysUntil: number) {
  if (daysUntil < 0) return `Overdue by ${-daysUntil} day${daysUntil === -1 ? "" : "s"}`;
  if (daysUntil === 0) return "Due today";
  if (daysUntil === 1) return "Due tomorrow";
  return `Due in ${daysUntil} days`;
}

/** "YYYY-MM-DD" minus N days (calendar maths, no timezone shift). */
function minusDays(ymd: string, days: number) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

type Interval = "six_months" | "twelve_months";
type Lead = 30 | 60 | 90;

// Same labels as the web (ClientAnnualConsentTab): "not renewed" is shown as "Not received" since Nov 2026.
const EVENT_LABEL = {
  setup: "Arrangement set up",
  received: "Consent received",
  not_renewed: "Not received",
  not_required: "Consent not required",
} as const;

/** Alert.alert has no buttons on web — confirm() there. */
function confirmAction(title: string, message: string, action: string, go: () => void) {
  if (Platform.OS === "web") {
    if (globalThis.confirm?.(`${title}\n\n${message}`) ?? true) go();
    return;
  }
  Alert.alert(title, message, [
    { text: "Back", style: "cancel" },
    { text: action, style: "destructive", onPress: go },
  ]);
}

/**
 * Ongoing client — web ClientAnnualConsentTab:
 * - **Annual consent** (CMS since 2026-10-16): any number of **named** arrangements, each with its own due date.
 *   Set one up (name + next due date); then upload the signed consent (saved as a client file, the due date moves
 *   on a year) or mark it not received (cancels it). The date can't be moved. Tap an arrangement for its actions
 *   and history (newest first).
 * - **Review**: how often, next review, when it shows on the dashboard, and optionally a card added to a
 *   workflow stage that many days before.
 * Dates use the JS DateField (no native picker).
 */
export function OngoingSection({ adviceId, clientId }: { adviceId: string; clientId: string }) {
  const { theme } = useOrgTheme();
  const q = useClientConsent(adviceId, clientId);
  const consent = useConsentAction(adviceId, clientId);
  const saveReview = useSaveReview(adviceId, clientId);

  // Set-up form.
  const [setupOpen, setSetupOpen] = React.useState(false);
  const [setupName, setSetupName] = React.useState("");
  const [setupDate, setSetupDate] = React.useState("");
  // Which arrangement is expanded.
  const [openId, setOpenId] = React.useState<string | null>(null);
  // Review form (null = the saved value).
  const [interval, setInterval] = React.useState<Interval | null>(null);
  const [nextReviewOn, setNextReviewOn] = React.useState<string | null>(null);
  const [leadDays, setLeadDays] = React.useState<Lead | null>(null);
  const [toWorkflow, setToWorkflow] = React.useState<boolean | null>(null);
  const [workflowId, setWorkflowId] = React.useState<string | null>(null);
  const [stageId, setStageId] = React.useState<string | null>(null);

  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorNote message={q.error.message} onRetry={() => void q.refetch()} />;
  const { review, workflows } = q.data;
  const arrangements = q.data.arrangements ?? [];

  const rInterval = interval ?? review?.interval ?? null;
  const rNext = nextReviewOn ?? review?.nextReviewOn ?? "";
  const rLead = leadDays ?? ((review?.leadDays as Lead | undefined) ?? null);
  const rToWorkflow = toWorkflow ?? review?.addToWorkflow ?? false;
  const rWorkflowId = workflowId ?? review?.workflowId ?? "";
  const rStageId = stageId ?? review?.stageId ?? "";
  const workflow = workflows.find((w) => w.id === rWorkflowId);
  const reviewComplete =
    !!rInterval && !!rNext && !!rLead && (!rToWorkflow || (!!workflow && workflow.stages.some((st) => st.id === rStageId)));
  const reviewDirty =
    rInterval !== review?.interval ||
    rNext !== review?.nextReviewOn ||
    rLead !== review?.leadDays ||
    rToWorkflow !== review?.addToWorkflow ||
    (rToWorkflow && (rWorkflowId !== (review?.workflowId ?? "") || rStageId !== (review?.stageId ?? "")));

  const onSetup = () =>
    consent.mutate(
      { action: "setup", name: setupName.trim(), nextDueOn: setupDate },
      {
        onSuccess: () => {
          setSetupOpen(false);
          setSetupName("");
          setSetupDate("");
          Alert.alert("Saved", "Annual consent set up.");
        },
        onError: (e) => Alert.alert("Couldn't set up consent", e.message),
      },
    );

  const onUpload = async (arrangementId: string) => {
    let file;
    try {
      file = await pickDocument();
    } catch (e) {
      Alert.alert("Couldn't open files", e instanceof Error ? e.message : "Please try again.");
      return;
    }
    if (!file) return;
    consent.mutate(
      { action: "received", arrangementId, file },
      {
        onSuccess: () => Alert.alert("Consent received", "The next one is due in a year. The file is also under Files."),
        onError: (e) => Alert.alert("Couldn't record consent", e.message),
      },
    );
  };

  const onNotRenewed = (a: ConsentArrangement) =>
    confirmAction("Mark as not received?", `This cancels the "${a.name}" consent arrangement for this client.`, "Cancel arrangement", () =>
      consent.mutate(
        { action: "not_renewed", arrangementId: a.id },
        { onError: (e) => Alert.alert("Couldn't cancel the arrangement", e.message) },
      ),
    );

  const onSaveReview = () =>
    saveReview.mutate(
      {
        interval: rInterval!,
        nextReviewOn: rNext,
        leadDays: rLead!,
        addToWorkflow: rToWorkflow,
        workflowId: rToWorkflow ? rWorkflowId : undefined,
        stageId: rToWorkflow ? rStageId : undefined,
      },
      {
        onSuccess: () => {
          setInterval(null);
          setNextReviewOn(null);
          setLeadDays(null);
          setToWorkflow(null);
          setWorkflowId(null);
          setStageId(null);
        },
        onError: (e) => Alert.alert("Couldn't save review", e.message),
      },
    );

  const busy = consent.isPending;
  const uploadingId = busy && consent.variables?.action === "received" ? consent.variables.arrangementId : null;

  return (
    <View style={{ gap: 14 }}>
      <Card icon={CalendarClock} iconBg="#F0FDFA" iconFg="#0F766E" title="Annual consent">
        <View style={{ gap: 12, paddingTop: 2 }}>
          <Text style={text.meta}>Each arrangement has its own name and due date. It stays on the dashboard until consent is received.</Text>

          {arrangements.length === 0 && !setupOpen ? (
            <View style={{ backgroundColor: "#F5F7FB", borderRadius: 14, padding: 14, gap: 4 }}>
              <Text style={{ fontFamily: F.bold, fontSize: 16, color: "#5B6B8C" }}>No annual consent</Text>
              <Text style={[text.body, { color: "#5B6B8C" }]}>Add a named arrangement and the date the next consent is due.</Text>
            </View>
          ) : null}

          {arrangements.map((a) => (
            <ArrangementRow
              key={a.id}
              arrangement={a}
              open={openId === a.id}
              onToggle={() => setOpenId(openId === a.id ? null : a.id)}
              busy={busy}
              uploading={uploadingId === a.id}
              onUpload={() => void onUpload(a.id)}
              onNotRenewed={() => onNotRenewed(a)}
            />
          ))}

          {setupOpen ? (
            <View style={{ gap: 10 }}>
              <View style={{ gap: 6 }}>
                <Text style={{ fontFamily: F.medium, fontSize: 13, color: "#3B4A68" }}>Name</Text>
                <TextInput
                  value={setupName}
                  onChangeText={setSetupName}
                  placeholder="e.g. Ongoing fee arrangement"
                  placeholderTextColor="#A3AFC6"
                  maxLength={80}
                  editable={!busy}
                  selectionColor={theme.base}
                  style={{ borderWidth: 1, borderColor: "#DCE3EE", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontFamily: F.regular, fontSize: 15, color: C.ink }}
                />
              </View>
              <DateField label="Next consent due" value={setupDate} onChange={setSetupDate} clearable={false} />
              <View style={{ flexDirection: "row", gap: 8, justifyContent: "flex-end" }}>
                <PillButton label="Cancel" onPress={() => setSetupOpen(false)} disabled={busy} />
                <PillButton
                  label={busy ? "Saving…" : "Save"}
                  filled
                  color={theme.base}
                  onPress={onSetup}
                  disabled={!setupName.trim() || !setupDate || busy}
                />
              </View>
            </View>
          ) : (
            <View style={{ alignItems: "flex-end" }}>
              <PillButton
                label={arrangements.length === 0 ? "Set up consent" : "Add another"}
                icon={Plus}
                filled
                color={theme.base}
                onPress={() => setSetupOpen(true)}
                disabled={busy}
              />
            </View>
          )}
        </View>
      </Card>

      <Card icon={Repeat} iconBg="#F0FDFA" iconFg="#0F766E" title="Review">
        <View style={{ gap: 14, paddingTop: 2 }}>
          {review ? (
            <View style={{ gap: 4, backgroundColor: "#F7F9FC", borderRadius: 14, padding: 12 }}>
              <Text style={{ fontFamily: F.semibold, fontSize: 15, color: C.ink }}>
                {review.interval === "six_months" ? "6 monthly review" : "12 monthly review"}
              </Text>
              <Text style={text.body}>
                {`Next review ${formatCalendarDate(review.nextReviewOn)}. It shows on the dashboard ${review.leadDays} days before, on ${formatCalendarDate(minusDays(review.nextReviewOn, review.leadDays))}.`}
              </Text>
              <Text style={text.meta}>{`Updated by ${review.updatedBy?.name ?? "Unknown"} · ${formatDateTime(review.updatedAt)}`}</Text>
            </View>
          ) : (
            <Text style={text.body}>No review set.</Text>
          )}

          <View style={{ gap: 8 }}>
            <Text style={{ fontFamily: F.medium, fontSize: 13, color: "#3B4A68" }}>How often</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {([
                ["six_months", "6 monthly", "Twice a year"],
                ["twelve_months", "12 monthly", "Once a year"],
              ] as const).map(([value, title, sub]) => {
                const active = rInterval === value;
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setInterval(value)}
                    style={{ flex: 1, borderWidth: 1.5, borderColor: active ? theme.base : "#DCE3EE", backgroundColor: active ? theme.soft : "#FFFFFF", borderRadius: 12, padding: 12 }}
                  >
                    <Text style={{ fontFamily: F.semibold, fontSize: 14.5, color: active ? theme.text : C.ink }}>{title}</Text>
                    <Text style={text.meta}>{sub}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <DateField label="Next review" value={rNext} onChange={setNextReviewOn} clearable={false} />

          <View style={{ gap: 8 }}>
            <Text style={{ fontFamily: F.medium, fontSize: 13, color: "#3B4A68" }}>When it shows on the dashboard</Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {([30, 60, 90] as const).map((d) => {
                const active = rLead === d;
                return (
                  <Pressable
                    key={d}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setLeadDays(d)}
                    style={{ flex: 1, alignItems: "center", borderWidth: 1.5, borderColor: active ? theme.base : "#DCE3EE", backgroundColor: active ? theme.soft : "#FFFFFF", borderRadius: 12, paddingVertical: 10 }}
                  >
                    <Text style={{ fontFamily: F.semibold, fontSize: 14.5, color: active ? theme.text : C.ink }}>{`${d} days`}</Text>
                    <Text style={text.meta}>before</Text>
                  </Pressable>
                );
              })}
            </View>
            {rNext && rLead ? (
              <Text style={text.meta}>{`It shows on your dashboard ${rLead} days before it is due: ${formatCalendarDate(minusDays(rNext, rLead))}.`}</Text>
            ) : null}
          </View>

          <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: C.hairline, paddingTop: 12 }}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: rToWorkflow, disabled: !rLead }}
              disabled={!rLead}
              onPress={() => setToWorkflow(!rToWorkflow)}
              style={{ flexDirection: "row", alignItems: "center", gap: 10, opacity: rLead ? 1 : 0.5 }}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  borderWidth: 1.5,
                  borderColor: rToWorkflow ? theme.base : "#C5CFE0",
                  backgroundColor: rToWorkflow ? theme.base : "#FFFFFF",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {rToWorkflow ? <Check size={14} color={theme.onBase} strokeWidth={3} /> : null}
              </View>
              <Text style={[text.body, { flex: 1 }]}>
                {rLead ? `Add a card to a workflow ${rLead} days before` : "Add a card to a workflow before the review"}
              </Text>
            </Pressable>
            {rToWorkflow ? (
              workflows.length === 0 ? (
                <Text style={text.meta}>Create a workflow first, then choose it here.</Text>
              ) : (
                <>
                  <Text style={{ fontFamily: F.medium, fontSize: 13, color: "#3B4A68" }}>Workflow</Text>
                  <Chips
                    options={workflows.map((w) => ({ id: w.id, label: w.name }))}
                    value={rWorkflowId}
                    onChange={(id) => {
                      setWorkflowId(id);
                      setStageId("");
                    }}
                  />
                  {workflow ? (
                    <>
                      <Text style={{ fontFamily: F.medium, fontSize: 13, color: "#3B4A68" }}>Stage</Text>
                      <Chips options={workflow.stages.map((st) => ({ id: st.id, label: st.name }))} value={rStageId} onChange={setStageId} />
                    </>
                  ) : null}
                </>
              )
            ) : null}
          </View>

          <View style={{ alignItems: "flex-end" }}>
            <PillButton
              label={saveReview.isPending ? "Saving…" : "Save review"}
              filled
              color={theme.base}
              disabled={!reviewComplete || !reviewDirty || saveReview.isPending}
              onPress={onSaveReview}
            />
          </View>
        </View>
      </Card>
    </View>
  );
}

/** One arrangement: name + due status; tap to show its actions (when active) and history. */
function ArrangementRow({
  arrangement: a,
  open,
  onToggle,
  busy,
  uploading,
  onUpload,
  onNotRenewed,
}: {
  arrangement: ConsentArrangement;
  open: boolean;
  onToggle: () => void;
  busy: boolean;
  uploading: boolean;
  onUpload: () => void;
  onNotRenewed: () => void;
}) {
  const { theme } = useOrgTheme();
  const active = a.status === "active";
  const tone = !active
    ? { bg: "#F5F7FB", fg: "#5B6B8C" }
    : a.daysUntil < 0
      ? { bg: "#FEF2F2", fg: "#B91C1C" }
      : a.daysUntil <= 60
        ? { bg: "#FFFBEB", fg: "#B45309" }
        : { bg: "#F0FDFA", fg: "#0F766E" };
  const Chevron = open ? ChevronDown : ChevronRight;
  const events = a.events ?? [];

  return (
    <View style={{ borderWidth: 1, borderColor: C.hairline, borderRadius: 14, overflow: "hidden" }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${a.name}, ${active ? dueLabel(a.daysUntil) : "not received"}`}
        onPress={onToggle}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, backgroundColor: tone.bg }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: F.semibold, fontSize: 15, color: C.ink }} numberOfLines={1}>
            {a.name}
          </Text>
          <Text style={[text.body, { color: tone.fg }]} numberOfLines={1}>
            {active
              ? `${dueLabel(a.daysUntil)} · Due ${formatCalendarDate(a.nextDueOn)}`
              : `Not received · Last due ${formatCalendarDate(a.nextDueOn)}`}
          </Text>
        </View>
        <Chevron size={18} color="#A3AFC6" strokeWidth={2.2} />
      </Pressable>

      {open ? (
        <View style={{ gap: 10, padding: 12 }}>
          {active ? (
            <>
              <Text style={text.meta}>Upload the signed consent, or mark it as not received. The date can&apos;t be moved.</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" }}>
                <PillButton label="Not received" onPress={onNotRenewed} disabled={busy} />
                <PillButton
                  label={uploading ? "Uploading…" : "Upload consent"}
                  icon={Upload}
                  filled
                  color={theme.base}
                  onPress={onUpload}
                  disabled={busy}
                />
              </View>
            </>
          ) : null}

          <Text style={[text.label, { letterSpacing: 1, marginTop: 2 }]}>HISTORY</Text>
          {events.length === 0 ? (
            <Text style={text.meta}>Nothing recorded yet.</Text>
          ) : (
            events.map((e, i) => (
              <View key={e.id} style={{ gap: 2, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.hairline }}>
                <Text style={text.value}>{EVENT_LABEL[e.kind] ?? "Updated"}</Text>
                <Text style={text.body}>{`Due ${formatCalendarDate(e.dueOn)}`}</Text>
                {e.file ? (
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={`Open ${e.file.fileName}`}
                    onPress={() => void openUrl(e.file?.fileUrl, theme.base)}
                    style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 2 }}
                  >
                    <FileText size={14} color={theme.text} strokeWidth={2} />
                    <Text style={[text.body, { color: theme.text, flexShrink: 1 }]} numberOfLines={1}>
                      {e.file.fileName}
                    </Text>
                  </Pressable>
                ) : null}
                <Text style={text.meta}>{`${e.recordedBy?.name ?? "Unknown"} · ${formatDateTime(e.createdAt)}`}</Text>
              </View>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}

/** A wrap of selectable chips (the workflow / stage pickers). */
function Chips({ options, value, onChange }: { options: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  const { theme } = useOrgTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.id)}
            style={{ borderWidth: 1.5, borderColor: on ? theme.base : "#DCE3EE", backgroundColor: on ? theme.soft : "#FFFFFF", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}
          >
            <Text style={{ fontFamily: F.semibold, fontSize: 13.5, color: on ? theme.text : C.ink }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
