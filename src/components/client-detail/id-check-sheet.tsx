import * as React from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useIdCheckIntakeLink, useSendIdCheck, useUpdateIdCheckContact } from "@/api/id-check.api";
import { C, F, PillButton, errorMessage, text } from "@/components/client-detail/ui";
import { ShareableLink } from "@/components/id-check/shareable-link";
import { normaliseAuMobile } from "@/lib/id-check/format";
import { Check, Link2, Pencil, Send, Users } from "@/lib/icons";
import { useOrgTheme } from "@/providers/org-theme-provider";
import type { IdCheckContact, IdCheckSendResult } from "@/types/id-check.types";

export type IdCheckSheetMode = "request" | "resend" | "edit";

const COPY: Record<IdCheckSheetMode, { title: string; hint: string }> = {
  request: { title: "Request ID check", hint: "Check your client's details, then text them the link or create one to send yourself." },
  resend: { title: "Send ID check again", hint: "Correct the mobile if needed, then send a new link. A request in progress is replaced." },
  edit: { title: "Edit ID check details", hint: "Fix a mistyped name, email or mobile. No new link is sent — use Send again for that." },
};

type Delivery = "sms" | "link" | "generic";

const DELIVERY: { key: Delivery; title: string; description: string; icon: typeof Send }[] = [
  { key: "sms", title: "Send by SMS", description: "Text the ID check link to the client's mobile.", icon: Send },
  { key: "link", title: "Create a personal link", description: "Make a link for this client to share yourself.", icon: Link2 },
  {
    key: "generic",
    title: "Generic link",
    description: "One reusable link for emails. The client enters their own details and confirms a code by SMS.",
    icon: Users,
  },
];

/** Web GenericVerificationLinkPanel copy. */
export const GENERIC_LINK_HINT =
  "Paste this into automated emails. The client enters their name, email and mobile, confirms a code by SMS, then completes ID verification.";

/**
 * Request / send again / edit an ID check — the web's SendIdVerificationDialog and the "Send again" /
 * "Edit details" dialogs, as one bottom sheet. Mount it only while open (fresh state each time).
 * A personal link is shown with Share / Open (share sheet → Copy, Mail, Messages…). `allowGeneric` adds the web's
 * third option, the org's reusable **generic link** (GET …/verification/intake-link) — on the ID Verification page only.
 */
export function IdCheckSheet({
  adviceId,
  mode,
  verificationClientId,
  initial,
  onClose,
  onSent,
  allowGeneric,
}: {
  adviceId: string;
  mode: IdCheckSheetMode;
  verificationClientId?: string;
  initial: IdCheckContact;
  onClose: () => void;
  /** After a send: called once the sheet is closed (e.g. open the new person). */
  onSent?: (result: IdCheckSendResult) => void;
  allowGeneric?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { theme } = useOrgTheme();
  const send = useSendIdCheck(adviceId);
  const update = useUpdateIdCheckContact(adviceId, verificationClientId ?? "");
  const [form, setForm] = React.useState<IdCheckContact>(initial);
  const [delivery, setDelivery] = React.useState<Delivery>("sms");
  const sms = delivery === "sms";
  const generic = delivery === "generic";
  const options = allowGeneric ? DELIVERY : DELIVERY.filter((d) => d.key !== "generic");
  const [error, setError] = React.useState<string | null>(null);
  const [link, setLink] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState<IdCheckSendResult | null>(null);
  const finish = () => {
    onClose();
    if (sent) onSent?.(sent);
  };
  const pending = send.isPending || update.isPending;

  const set = (key: keyof IdCheckContact) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setError(null);
  };

  const validate = (): string | null => {
    if (!form.firstName.trim() || !form.lastName.trim()) return "Enter the client's first and last name.";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return "Enter a valid email address.";
    if (!normaliseAuMobile(form.phone)) return "Enter a valid Australian mobile, like 0412 345 678.";
    return null;
  };

  const submit = () => {
    const problem = validate();
    if (problem) return setError(problem);
    const contact = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
    };
    if (mode === "edit") {
      update.mutate(contact, {
        onSuccess: () => {
          onClose();
          Alert.alert("Details updated", "The ID check details were saved. No new link was sent.");
        },
        onError: (e) => setError(errorMessage(e)),
      });
      return;
    }
    send.mutate(
      { ...contact, sendSms: sms, verificationClientId },
      {
        onSuccess: (res) => {
          if (res.smsSent) {
            onClose();
            onSent?.(res);
            Alert.alert("ID check sent", `We texted the link to ${contact.firstName}. You'll see the status here as they go.`);
          } else {
            setSent(res);
            setLink(res.linkUrl);
          }
        },
        onError: (e) => setError(errorMessage(e)),
      },
    );
  };

  const copy = COPY[mode];

  return (
    <Modal visible transparent animationType="slide" onRequestClose={pending ? undefined : finish} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel="Close" onPress={pending ? undefined : finish} style={{ position: "absolute", inset: 0, backgroundColor: "rgba(13,27,62,0.35)" }} />
        <View style={{ backgroundColor: "#FFFFFF", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingBottom: insets.bottom + 14, maxHeight: "90%" }}>
          <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: "#DCE3EE", marginBottom: 12 }} />
          <View style={{ paddingHorizontal: 20, marginBottom: 12, gap: 3 }}>
            <Text style={{ fontFamily: F.bold, fontSize: 18, color: C.ink }}>{link ? "ID check link ready" : generic ? "Generic link" : copy.title}</Text>
            <Text style={[text.meta, { fontSize: 13, lineHeight: 18 }]}>
              {link
                ? "Share this link with your client. It opens the secure ID check on their phone."
                : generic
                  ? "Copy it into an email. The client identifies themselves before the ID check."
                  : copy.hint}
            </Text>
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 14, paddingBottom: 6 }} keyboardShouldPersistTaps="handled">
            {link ? (
              <ShareableLink url={link} label="ID check link" />
            ) : (
              <>
                {mode !== "edit" ? (
                  <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
                    {options.map((d) => {
                      const active = d.key === delivery;
                      const Icon = d.icon;
                      return (
                        <Pressable
                          key={d.title}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active, disabled: pending }}
                          disabled={pending}
                          onPress={() => {
                            setDelivery(d.key);
                            setError(null);
                          }}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 12,
                            padding: 12,
                            borderRadius: 14,
                            borderWidth: 1.5,
                            borderColor: active ? theme.base : "#E6ECF5",
                            backgroundColor: active ? theme.soft : "#FAFBFD",
                          }}
                        >
                          <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: active ? "#FFFFFF" : "#F1F4FA", alignItems: "center", justifyContent: "center" }}>
                            <Icon size={16} color={active ? theme.text : "#7089B8"} strokeWidth={2} />
                          </View>
                          <View style={{ flex: 1, gap: 1 }}>
                            <Text style={{ fontFamily: F.semibold, fontSize: 14.5, color: C.ink }}>{d.title}</Text>
                            <Text style={{ fontFamily: F.regular, fontSize: 12.5, lineHeight: 17, color: C.muted }}>{d.description}</Text>
                          </View>
                          <View
                            style={{
                              width: 20,
                              height: 20,
                              borderRadius: 10,
                              borderWidth: active ? 0 : 1.5,
                              borderColor: "#C9D3E4",
                              backgroundColor: active ? theme.base : "#FFFFFF",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            {active ? <Check size={12} color={theme.onBase} strokeWidth={3} /> : null}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}

                {generic ? (
                  <GenericLinkPanel adviceId={adviceId} />
                ) : (
                <>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Field label="First name" value={form.firstName} onChangeText={set("firstName")} editable={!pending} autoComplete="given-name" style={{ flex: 1 }} />
                  <Field label="Last name" value={form.lastName} onChangeText={set("lastName")} editable={!pending} autoComplete="family-name" style={{ flex: 1 }} />
                </View>
                <Field label="Email" value={form.email} onChangeText={set("email")} editable={!pending} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
                <Field label="Mobile (AU)" value={form.phone} onChangeText={set("phone")} editable={!pending} keyboardType="phone-pad" placeholder="0412 345 678" autoComplete="tel" />

                {error ? (
                  <View style={{ backgroundColor: "#FEF2F2", borderRadius: 12, padding: 12 }}>
                    <Text style={{ fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: C.danger }}>{error}</Text>
                  </View>
                ) : null}
                </>
                )}
              </>
            )}
          </ScrollView>

          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, paddingHorizontal: 20, paddingTop: 12 }}>
            {link || generic ? (
              <PillButton label="Done" filled color={theme.base} onPress={finish} />
            ) : (
              <>
                <PillButton label="Cancel" onPress={onClose} disabled={pending} />
                <PillButton
                  label={
                    mode === "edit"
                      ? update.isPending
                        ? "Saving…"
                        : "Save details"
                      : send.isPending
                        ? sms
                          ? "Sending…"
                          : "Creating…"
                        : sms
                          ? "Send SMS"
                          : "Create link"
                  }
                  icon={mode === "edit" ? Pencil : sms ? Send : Link2}
                  filled
                  color={theme.base}
                  onPress={submit}
                  disabled={pending}
                />
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({
  label,
  style,
  ...input
}: { label: string; style?: ViewStyle } & Omit<React.ComponentProps<typeof TextInput>, "style">) {
  const { theme } = useOrgTheme();
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={[{ gap: 6 }, style]}>
      <Text style={text.label}>{label}</Text>
      <TextInput
        {...input}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholderTextColor="#A3AFC6"
        selectionColor={theme.base}
        autoCorrect={false}
        style={{
          borderWidth: 1,
          borderColor: focused ? theme.base : "#DCE3EE",
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: Platform.OS === "ios" ? 11 : 8,
          fontFamily: F.regular,
          fontSize: 15,
          color: C.ink,
          backgroundColor: input.editable === false ? "#F7F9FC" : "#FFFFFF",
        }}
      />
    </View>
  );
}

/** The org's reusable generic link (web GenericVerificationLinkPanel, `plain`). */
export function GenericLinkPanel({ adviceId }: { adviceId: string }) {
  const intake = useIdCheckIntakeLink(adviceId);
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: F.regular, fontSize: 13, lineHeight: 18, color: C.muted }}>{GENERIC_LINK_HINT}</Text>
      {intake.isPending ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 }}>
          <ActivityIndicator size="small" color="#8A97B5" />
          <Text style={text.meta}>Preparing link…</Text>
        </View>
      ) : intake.isError ? (
        <Text style={{ fontFamily: F.regular, fontSize: 13, color: C.danger }}>{errorMessage(intake.error, "Could not load the generic link.")}</Text>
      ) : (
        <ShareableLink url={intake.data} label="Generic link" />
      )}
    </View>
  );
}
