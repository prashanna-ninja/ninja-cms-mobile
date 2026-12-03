import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import * as React from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { useIdCheckDetail } from "@/api/id-check.api";
import { AppHeader } from "@/components/app-header";
import { IdCheckDetailView } from "@/components/client-detail/id-check-section";
import { IdCheckSheet, type IdCheckSheetMode } from "@/components/client-detail/id-check-sheet";
import { C, F } from "@/components/client-detail/ui";
import { nameInitials } from "@/lib/format";
import { ArrowLeft } from "@/lib/icons";
import { useOrgTheme } from "@/providers/org-theme-provider";
import type { IdCheckContact } from "@/types/id-check.types";

/**
 * One ID check person — the web's /portal/[adviceId]/verification/[clientId]: name header, then the
 * same status / checks / requests view as the client record's ID Check section. docs/17-ID-CHECK.md.
 */
export function IdCheckPersonScreen({ fallbackPath }: { fallbackPath: "/id-check" | "/clients/id-checks" }) {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { org, theme } = useOrgTheme();
  const queryClient = useQueryClient();
  const detail = useIdCheckDetail(org?.id, id);
  const [sheet, setSheet] = React.useState<{ mode: IdCheckSheetMode; initial: IdCheckContact; id?: string } | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);

  const person = detail.data ? `${detail.data.firstName} ${detail.data.lastName}`.trim() : name || "ID check";

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ["id-check", org?.id ?? ""] });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View className="bg-background flex-1">
      <AppHeader />
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingTop: 16, gap: 12, paddingBottom: 36 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.base} colors={[theme.base]} />}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace(fallbackPath))}
          hitSlop={10}
          style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", marginBottom: 2 }}
        >
          <ArrowLeft size={17} color={C.ink} strokeWidth={2.2} />
          <Text style={{ fontFamily: F.semibold, fontSize: 14, color: C.ink }}>Go back</Text>
        </Pressable>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 4 }}>
          <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: theme.base, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: F.semibold, fontSize: 18, color: theme.onBase }}>{nameInitials(person)}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text numberOfLines={2} style={{ fontFamily: F.bold, fontSize: 22, color: C.ink }}>
              {person}
            </Text>
            <Text style={{ fontFamily: F.regular, fontSize: 13.5, color: C.muted }}>{detail.data?.advice.name ?? org?.name ?? ""}</Text>
          </View>
        </View>

        {org?.id && id ? <IdCheckDetailView adviceId={org.id} verificationClientId={id} onOpenSheet={setSheet} /> : null}
      </ScrollView>

      {sheet && org?.id ? (
        <IdCheckSheet adviceId={org.id} mode={sheet.mode} verificationClientId={sheet.id} initial={sheet.initial} onClose={() => setSheet(null)} />
      ) : null}
    </View>
  );
}
