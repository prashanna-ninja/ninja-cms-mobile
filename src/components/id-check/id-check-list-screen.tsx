import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import * as React from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";

import { useIdCheckIntakeLink, useIdCheckList, type IdCheckListFilters } from "@/api/id-check.api";
import { AppHeader } from "@/components/app-header";
import { GENERIC_LINK_HINT, IdCheckSheet } from "@/components/client-detail/id-check-sheet";
import { ShareableLink } from "@/components/id-check/shareable-link";
import { HeaderAddButton } from "@/components/header-add-button";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ApiError } from "@/lib/api-client";
import { formatDateTime, nameInitials } from "@/lib/format";
import { formatAuMobile, statusTone } from "@/lib/id-check/format";
import { ArrowLeft, Bell, ChevronRight, Inbox, Link2, Search, ShieldCheck, X } from "@/lib/icons";
import { useOrgTheme } from "@/providers/org-theme-provider";
import type { IdCheckListItem, IdCheckStatus } from "@/types/id-check.types";

const FONT = {
  regular: "BricolageGrotesque_400Regular",
  medium: "BricolageGrotesque_500Medium",
  semibold: "BricolageGrotesque_600SemiBold",
  bold: "BricolageGrotesque_700Bold",
};

const STATUSES: { key: IdCheckStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "verified", label: "Verified" },
  { key: "in_progress", label: "In progress" },
  { key: "failed", label: "Not verified" },
  { key: "pending", label: "Pending" },
];

const EMPTY = { firstName: "", lastName: "", email: "", phone: "" };

/**
 * ID Verification — the web's /portal/[adviceId]/verification list on a phone: everyone you've sent
 * an ID check, newest request first; search (name, email, mobile), status chips, **+** = new ID check.
 * Used by the ID Check tab and by Clients → shield button (`showBack`). `openPath` is the detail route
 * in the current stack. docs/17-ID-CHECK.md.
 */
export function IdCheckListScreen({ openPath, showBack }: { openPath: "/id-check/[id]" | "/clients/id-checks/[id]"; showBack?: boolean }) {
  const { org, theme } = useOrgTheme();
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = React.useState("");
  const search = useDebouncedValue(searchInput.trim(), 350);
  const [status, setStatus] = React.useState<IdCheckListFilters["status"]>("all");
  const filters = React.useMemo(() => ({ search, status }), [search, status]);
  const [creating, setCreating] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);

  const query = useIdCheckList(org?.id, filters);
  const pages = query.data?.pages;
  const people = React.useMemo(() => pages?.flatMap((p) => p.clients) ?? [], [pages]);
  const total = pages?.[0]?.total ?? 0;
  const filtered = !!search || status !== "all";

  const open = (id: string, name?: string) => router.push({ pathname: openPath, params: { id, name } });

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["id-check", org?.id ?? ""] });
    } finally {
      setRefreshing(false);
    }
  };

  const header = (
    <View style={{ gap: 14, paddingBottom: 6 }}>
      {showBack ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/clients"))}
          hitSlop={10}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" }}
        >
          <ArrowLeft size={17} color="#0D1B3E" strokeWidth={2.2} />
          <Text style={{ fontFamily: FONT.semibold, fontSize: 14, color: "#0D1B3E" }}>Clients</Text>
        </Pressable>
      ) : null}

      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: theme.soft, alignItems: "center", justifyContent: "center" }}>
          <ShieldCheck size={19} color={theme.text} strokeWidth={2} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Text style={{ fontFamily: FONT.bold, fontSize: 22, color: "#0D1B3E" }}>ID Verification</Text>
            {pages ? (
              <View style={{ backgroundColor: theme.soft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                <Text style={{ fontFamily: FONT.bold, fontSize: 11.5, color: theme.text }}>{String(total)}</Text>
              </View>
            ) : null}
          </View>
          <Text style={{ fontFamily: FONT.regular, fontSize: 13, color: "#7089B8" }}>{"Everyone you’ve sent an ID check to."}</Text>
        </View>
        <HeaderAddButton label="New ID check" onPress={() => setCreating(true)} />
      </View>

      {org?.id ? <GenericLinkCard adviceId={org.id} /> : null}

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          backgroundColor: "#FFFFFF",
          borderWidth: 1,
          borderColor: "#DCE3EE",
          borderRadius: 14,
          paddingHorizontal: 12,
          height: 46,
        }}
      >
        <Search size={17} color="#8A97B5" strokeWidth={2} />
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          placeholder="Search by name, email, or mobile"
          placeholderTextColor="#A3AFC6"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          selectionColor={theme.base}
          style={{ flex: 1, fontFamily: FONT.regular, fontSize: 15, color: "#0D1B3E", paddingVertical: 0 }}
        />
        {searchInput ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setSearchInput("")} hitSlop={10}>
            <X size={17} color="#8A97B5" strokeWidth={2.2} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {STATUSES.map((s) => {
          const active = s.key === status;
          return (
            <Pressable
              key={s.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setStatus(s.key)}
              style={{
                paddingHorizontal: 13,
                paddingVertical: 8,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: active ? theme.base : "#DCE3EE",
                backgroundColor: active ? theme.soft : "#FFFFFF",
              }}
            >
              <Text style={{ fontFamily: active ? FONT.semibold : FONT.medium, fontSize: 13, color: active ? theme.text : "#0D1B3E" }}>{s.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View className="bg-background flex-1">
      <AppHeader />
      <FlatList<IdCheckListItem>
        data={people}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => <PersonCard person={item} onPress={() => open(item.id, `${item.firstName} ${item.lastName}`.trim())} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListHeaderComponent={header}
        ListHeaderComponentStyle={{ marginBottom: 12 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.base} colors={[theme.base]} />}
        ListEmptyComponent={
          query.isPending ? (
            <View style={{ gap: 10 }}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={{ height: 96, borderRadius: 16, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E4EAF3", opacity: 0.7 }} />
              ))}
            </View>
          ) : query.isError ? (
            <EmptyState
              title="Couldn't load ID checks"
              message={query.error instanceof ApiError ? query.error.message : "Please try again."}
              action={{ label: "Try again", onPress: () => void query.refetch() }}
            />
          ) : filtered ? (
            <EmptyState title="No matching ID checks" message="Try a different search or status." />
          ) : (
            <EmptyState
              title="No ID checks yet"
              message="Send your first one with the + button. Your client verifies with photo ID and a selfie."
              action={{ label: "New ID check", onPress: () => setCreating(true) }}
            />
          )
        }
        ListFooterComponent={
          query.isFetchingNextPage ? <ActivityIndicator color={theme.base} style={{ paddingVertical: 16 }} /> : null
        }
      />

      {creating && org?.id ? (
        <IdCheckSheet
          adviceId={org.id}
          mode="request"
          initial={EMPTY}
          onClose={() => setCreating(false)}
          onSent={(res) => open(res.clientId)}
          allowGeneric
        />
      ) : null}
    </View>
  );
}

/**
 * The org's reusable generic link, like the web panel above its list. Hidden when the CMS doesn't offer it (403);
 * other errors show inline so the adviser knows the link didn't load.
 */
function GenericLinkCard({ adviceId }: { adviceId: string }) {
  const { theme } = useOrgTheme();
  const intake = useIdCheckIntakeLink(adviceId);
  if (intake.error instanceof ApiError && intake.error.status === 403) return null;
  return (
    <View style={{ backgroundColor: "#FFFFFF", borderRadius: 18, borderWidth: 1, borderColor: "#E4EAF3", padding: 14, gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: theme.soft, alignItems: "center", justifyContent: "center" }}>
          <Link2 size={15} color={theme.text} strokeWidth={2.1} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: FONT.semibold, fontSize: 14.5, color: "#0D1B3E" }}>Generic link</Text>
          <Text style={{ fontFamily: FONT.regular, fontSize: 12.5, lineHeight: 17, color: "#7089B8" }}>{GENERIC_LINK_HINT}</Text>
        </View>
      </View>
      {intake.isPending ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ActivityIndicator size="small" color="#8A97B5" />
          <Text style={{ fontFamily: FONT.regular, fontSize: 12.5, color: "#9AA6BF" }}>Preparing link…</Text>
        </View>
      ) : intake.isError ? (
        <Pressable accessibilityRole="button" onPress={() => void intake.refetch()} hitSlop={6}>
          <Text style={{ fontFamily: FONT.regular, fontSize: 13, color: "#DC2626" }}>
            {`${intake.error instanceof Error ? intake.error.message : "Could not load the generic link."} Tap to retry.`}
          </Text>
        </Pressable>
      ) : (
        <ShareableLink url={intake.data} />
      )}
    </View>
  );
}

/** One person: monogram, name, status badge, contact, last request (+ "report updated"). */
function PersonCard({ person, onPress }: { person: IdCheckListItem; onPress: () => void }) {
  const { theme } = useOrgTheme();
  const [pressed, setPressed] = React.useState(false);
  const name = `${person.firstName} ${person.lastName}`.trim() || person.email;
  const tone = statusTone(person.identityVerified ? "verified" : person.status, theme);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${tone.label}`}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        backgroundColor: pressed ? "#F7F9FC" : "#FFFFFF",
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "#E4EAF3",
        padding: 14,
      }}
    >
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: theme.soft, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: FONT.semibold, fontSize: 14, color: theme.text }}>{nameInitials(name)}</Text>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: FONT.semibold, fontSize: 15.5, color: "#0D1B3E" }}>
            {name}
          </Text>
          <View style={{ borderRadius: 999, backgroundColor: tone.bg, borderWidth: 1, borderColor: tone.ring, paddingHorizontal: 7, paddingVertical: 1 }}>
            <Text style={{ fontFamily: FONT.semibold, fontSize: 11, color: tone.fg }}>{tone.label}</Text>
          </View>
        </View>
        <Text numberOfLines={1} style={{ fontFamily: FONT.regular, fontSize: 13, color: "#5B6B8C" }}>
          {[person.email, formatAuMobile(person.phone)].filter(Boolean).join(" · ")}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ fontFamily: FONT.regular, fontSize: 12, color: "#9AA6BF" }}>
            {person.latestRequestedAt ? `Requested ${formatDateTime(person.latestRequestedAt)}` : `Added ${formatDateTime(person.createdAt)}`}
          </Text>
          {person.reportUpdated ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
              <Bell size={11} color="#B45309" strokeWidth={2.2} />
              <Text style={{ fontFamily: FONT.medium, fontSize: 11.5, color: "#B45309" }}>Report updated</Text>
            </View>
          ) : null}
        </View>
      </View>
      <ChevronRight size={18} color="#A3AFC6" strokeWidth={2.2} />
    </Pressable>
  );
}

function EmptyState({ title, message, action }: { title: string; message: string; action?: { label: string; onPress: () => void } }) {
  const { theme } = useOrgTheme();
  return (
    <View
      style={{
        alignItems: "center",
        gap: 8,
        paddingVertical: 36,
        paddingHorizontal: 24,
        borderRadius: 18,
        borderWidth: 1.5,
        borderStyle: "dashed",
        borderColor: "#DCE3EE",
        backgroundColor: "#FFFFFF",
      }}
    >
      <Inbox size={24} color="#9AAACB" strokeWidth={1.8} />
      <Text style={{ fontFamily: FONT.semibold, fontSize: 15, color: "#0D1B3E" }}>{title}</Text>
      <Text style={{ fontFamily: FONT.regular, fontSize: 13.5, color: "#6B7A99", textAlign: "center" }}>{message}</Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} hitSlop={8} style={{ marginTop: 4 }}>
          <Text style={{ fontFamily: FONT.semibold, fontSize: 14, color: theme.text }}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
