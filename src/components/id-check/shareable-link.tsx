import * as React from "react";
import { Platform, Pressable, Share, Text, View } from "react-native";

import { C, F, text } from "@/components/client-detail/ui";
import { ExternalLink, Share2 } from "@/lib/icons";
import { openUrl } from "@/lib/open-url";
import { useOrgTheme } from "@/providers/org-theme-provider";

/**
 * A link in a soft box with **Share** (share sheet → Copy, Mail, Messages…) and **Open** (in-app browser) —
 * the web's ShareableLinkBlock (copy + open icons). No clipboard module: the share sheet has Copy.
 */
export function ShareableLink({ url, label }: { url: string; label?: string }) {
  const { theme } = useOrgTheme();
  const share = () => void Share.share(Platform.OS === "ios" ? { url } : { message: url });
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={text.label}>{label}</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1, borderRadius: 12, borderWidth: 1, borderColor: "#E3EAF5", backgroundColor: "#F7F9FC", paddingHorizontal: 12, paddingVertical: 10 }}>
          <Text selectable numberOfLines={2} style={{ fontFamily: F.medium, fontSize: 13, lineHeight: 18, color: C.ink }}>
            {url}
          </Text>
        </View>
        <IconAction label="Share link" onPress={share} icon={Share2} color={theme.text} />
        <IconAction label="Open link" onPress={() => void openUrl(url, theme.base)} icon={ExternalLink} color={theme.text} />
      </View>
    </View>
  );
}

function IconAction({
  label,
  icon: Icon,
  onPress,
  color,
}: {
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  onPress: () => void;
  color: string;
}) {
  const { theme } = useOrgTheme();
  const [pressed, setPressed] = React.useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={4}
      style={{
        width: 40,
        height: 40,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#DCE3EE",
        backgroundColor: pressed ? theme.soft : "#FFFFFF",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon size={17} color={color} strokeWidth={2.1} />
    </Pressable>
  );
}
