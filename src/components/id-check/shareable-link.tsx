import { requireOptionalNativeModule } from "expo";
import * as React from "react";
import { Alert, Platform, Pressable, Share, Text, View } from "react-native";

import { C, F, text } from "@/components/client-detail/ui";
import { Check, Copy, ExternalLink, Share2 } from "@/lib/icons";
import { openUrl } from "@/lib/open-url";
import { useOrgTheme } from "@/providers/org-theme-provider";

type IconComponent = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/**
 * Copy to the clipboard. expo-clipboard is a native module (added 2026-12-03), so it's probed first and
 * imported lazily: a dev build made before it falls back to the share sheet (which has Copy) instead of crashing.
 */
async function copyText(value: string): Promise<boolean> {
  if (Platform.OS === "web") {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      return false;
    }
  }
  if (!requireOptionalNativeModule("ExpoClipboard")) return false;
  const Clipboard = await import("expo-clipboard");
  return Clipboard.setStringAsync(value);
}

const shareText = (value: string) => void Share.share(Platform.OS === "ios" ? { url: value } : { message: value });

/**
 * A link in a soft box, then **Copy** (clipboard, "Copied" for 2 s), **Share** (share sheet) and **Open**
 * (in-app browser) — the web's ShareableLinkBlock (copy + open icons) for a phone.
 */
export function ShareableLink({ url, label }: { url: string; label?: string }) {
  const { theme } = useOrgTheme();
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async () => {
    const ok = await copyText(url).catch(() => false);
    if (!ok) {
      // Old build without the clipboard module → the share sheet still offers Copy.
      if (Platform.OS !== "web") shareText(url);
      else Alert.alert("Couldn't copy", "Select the link and copy it.");
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <View style={{ gap: 8 }}>
      {label ? <Text style={text.label}>{label}</Text> : null}
      <View style={{ borderRadius: 12, borderWidth: 1, borderColor: "#E3EAF5", backgroundColor: "#F7F9FC", paddingHorizontal: 12, paddingVertical: 10 }}>
        <Text selectable numberOfLines={2} style={{ fontFamily: F.medium, fontSize: 13, lineHeight: 18, color: C.ink }}>
          {url}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <LinkAction
          label={copied ? "Copied" : "Copy"}
          a11y="Copy link"
          icon={copied ? Check : Copy}
          color={copied ? "#047857" : theme.text}
          onPress={() => void copy()}
        />
        <LinkAction label="Share" a11y="Share link" icon={Share2} color={theme.text} onPress={() => shareText(url)} />
        <LinkAction label="Open" a11y="Open link" icon={ExternalLink} color={theme.text} onPress={() => void openUrl(url, theme.base)} />
      </View>
    </View>
  );
}

function LinkAction({ label, a11y, icon: Icon, color, onPress }: { label: string; a11y: string; icon: IconComponent; color: string; onPress: () => void }) {
  const { theme } = useOrgTheme();
  const [pressed, setPressed] = React.useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{
        flex: 1,
        height: 38,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#DCE3EE",
        backgroundColor: pressed ? theme.soft : "#FFFFFF",
      }}
    >
      <Icon size={15} color={color} strokeWidth={2.2} />
      <Text style={{ fontFamily: F.semibold, fontSize: 13, color }}>{label}</Text>
    </Pressable>
  );
}
