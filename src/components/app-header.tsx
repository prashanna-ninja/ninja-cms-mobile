import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as React from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { NinjaCmsLogo } from "@/components/brand/ninja-cms-logo";
import { OrgLogo } from "@/components/org-logo";
import { initials } from "@/lib/user-display";
import { useOrgTheme } from "@/providers/org-theme-provider";
import { useSession } from "@/providers/session-provider";

/**
 * The signed-in app bar, shared by every tab: the **active org's logo** (`Advice.logo`, left-aligned, 32pt
 * high; no logo → an org-colour monogram + the org name — 2026-12-03, was the Ninja CMS wordmark) and the
 * user's initials, which open Settings (sign out lives there now). Before an org is picked it falls back to
 * the Ninja CMS wordmark.
 * Owns the top safe-area inset and the dark status bar.
 */
export function AppHeader() {
  const insets = useSafeAreaInsets();
  const { data: session } = useSession();
  const { org, theme } = useOrgTheme();
  const [pressed, setPressed] = React.useState(false);

  return (
    <View
      className="bg-card border-border flex-row items-center justify-between border-b px-5 pb-3"
      style={{ paddingTop: insets.top + 10 }}
    >
      <StatusBar style="dark" />
      {org ? <OrgLogo height={36} maxWidth={180} surface="light" /> : <NinjaCmsLogo width={88} color={theme.logoTint} />}
      {/* Plain style object (NativeWind drops Pressable function styles). */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open settings"
        onPress={() => router.navigate("/settings")}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        hitSlop={10}
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: theme.soft,
          borderWidth: 1.5,
          borderColor: theme.line,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.6 : 1,
        }}
      >
        <Text style={{ fontFamily: "BricolageGrotesque_700Bold", fontSize: 13, color: theme.text }}>
          {initials(session?.user)}
        </Text>
      </Pressable>
    </View>
  );
}
