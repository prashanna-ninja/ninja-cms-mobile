import { requireOptionalNativeModule } from "expo";
import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import { API_BASE_URL } from "@/constants/env";
import { readCookie } from "@/lib/api-client";
import { holdAppIconSwitch } from "@/lib/app-icon";
import { SharingUnavailableError } from "@/lib/fact-find/pdf";

export type IdCheckPdfKind = "report" | "id";

const ROUTE: Record<IdCheckPdfKind, string> = { report: "report-pdf", id: "id-pdf" };

const fileName = (kind: IdCheckPdfKind, person: string) => {
  const safe = person.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Client";
  return kind === "report" ? `ID Verification - ${safe}.pdf` : `ID Document - ${safe}.pdf`;
};

/**
 * Download the ID Verification report or the ID document PDF (web "Download report" / "Download ID")
 * and hand it to the share sheet — same native path as the fact-find PDF (cookie in our header,
 * file in the cache). Downloading the report also marks an "updated report" as seen on the server.
 */
export async function shareIdCheckPdf(
  adviceId: string,
  verificationClientId: string,
  kind: IdCheckPdfKind,
  personName: string,
): Promise<void> {
  const url = `${API_BASE_URL}/api/portal/${encodeURIComponent(adviceId)}/verification/${encodeURIComponent(verificationClientId)}/${ROUTE[kind]}`;
  const name = fileName(kind, personName);
  const cookie = readCookie();

  if (Platform.OS === "web") return downloadOnWeb(url, name);

  if (!requireOptionalNativeModule("ExpoSharing")) throw new SharingUnavailableError();
  const Sharing = await import("expo-sharing");

  const dir = new Directory(Paths.cache, "id-check");
  dir.create({ intermediates: true, idempotent: true });
  let file: File;
  try {
    file = await File.downloadFileAsync(url, new File(dir, name), {
      headers: cookie ? { Cookie: cookie } : {},
      idempotent: true,
    });
  } catch (err) {
    const status = err instanceof Error ? err.message.match(/\b(4\d\d|5\d\d)\b/)?.[1] : undefined;
    throw new Error(
      status === "401"
        ? "Your session has expired. Sign in again and retry."
        : status === "403"
          ? "You don't have access to this ID check."
          : status === "404" || status === "422"
            ? kind === "report"
              ? "There's no verified report for this client yet."
              : "There's no ID document for this client yet."
            : "The PDF couldn't be downloaded. Please try again.",
    );
  }
  await holdAppIconSwitch(() => Sharing.shareAsync(file.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: name }));
}

/** react-native-web (mock testing): fetch the blob and click a download link, like the web portal. */
async function downloadOnWeb(url: string, name: string) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(body.message || "The PDF couldn't be downloaded.");
  }
  const blobUrl = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}
