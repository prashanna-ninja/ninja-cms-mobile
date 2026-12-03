import { Image } from "expo-image";
import * as React from "react";
import { Text, View } from "react-native";

import { useStoredImage } from "@/lib/stored-file";
import { useOrgTheme } from "@/providers/org-theme-provider";

/** "Cobalt Licensee Solutions" → "CL" (web PortalNav does the same). */
function initials(name: string): string {
  return (
    (name || "?")
      .split(" ")
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

/**
 * The active org's logo, for headers on the org-coloured background.
 *
 * Mirrors the web portal nav (app/portal/[adviceId]/_components/PortalNav.tsx):
 * the `Advice.logo` image when there is one, otherwise a translucent initials
 * tile. The logo is a stored CMS file (R2, old S3 or the CMS database — lib/stored-file.ts); expo-image caches it to disk so it's there
 * offline and on the next cold start.
 */
export function OrgLogo({
  height = 32,
  maxWidth = 160,
  surface = "brand",
}: {
  height?: number;
  maxWidth?: number;
  /** "brand" = on the org-coloured background (translucent fallback); "light" = on white (app header). */
  surface?: "brand" | "light";
}) {
  const { org, theme } = useOrgTheme();
  const logo = useStoredImage(org?.logo);
  // Light surface: the logo sits on an org-colour chip sized to the image (logos are made for the web's
  // org-coloured nav, so a white logo would vanish on white). Aspect ratio arrives with onLoad.
  const [aspect, setAspect] = React.useState<number | null>(null);

  if (org?.logo && !logo.failed && surface === "light") {
    const inner = height - 10;
    const width = Math.min(maxWidth - 16, inner * (aspect ?? 3));
    return (
      <View style={{ height, borderRadius: 10, backgroundColor: theme.base, paddingHorizontal: 8, justifyContent: "center", alignSelf: "flex-start" }}>
        <Image
          source={logo.source}
          style={{ height: inner, width }}
          contentFit="contain"
          cachePolicy="disk"
          onLoad={(e) => {
            const { width: w, height: h } = e.source;
            if (w > 0 && h > 0) setAspect(w / h);
          }}
          onError={logo.onError}
          accessibilityLabel={org.name}
        />
      </View>
    );
  }

  if (org?.logo && !logo.failed) {
    return (
      <Image
        source={logo.source}
        style={{ height, width: maxWidth }}
        contentFit="contain"
        contentPosition="left"
        cachePolicy="disk"
        onError={logo.onError}
        accessibilityLabel={org.name}
      />
    );
  }

  if (surface === "light") {
    // No logo (or it failed): an org-colour monogram tile + the org name, so the header still reads as "theirs".
    return (
      <View accessibilityLabel={org?.name ?? "Ninja CMS"} style={{ flexDirection: "row", alignItems: "center", gap: 9, maxWidth }}>
        <View style={{ height, width: height, borderRadius: 9, backgroundColor: theme.base, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: theme.onBase, fontFamily: "BricolageGrotesque_700Bold", fontSize: height * 0.38 }}>{initials(org?.name ?? "Ninja CMS")}</Text>
        </View>
        <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: "BricolageGrotesque_700Bold", fontSize: 16, color: theme.text }}>
          {org?.name ?? "Ninja CMS"}
        </Text>
      </View>
    );
  }

  return (
    <View
      accessibilityLabel={org?.name ?? "Ninja CMS"}
      style={{
        height,
        width: height,
        borderRadius: 8,
        backgroundColor: "rgba(255,255,255,0.15)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.2)",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: theme.onBase, fontFamily: "BricolageGrotesque_700Bold", fontSize: height * 0.38 }}>
        {initials(org?.name ?? "Ninja CMS")}
      </Text>
    </View>
  );
}
