import * as SecureStore from "expo-secure-store";
import * as React from "react";

import { APP_SCHEME } from "@/constants/env";

/**
 * Small on-device app preferences, per signed-in user (not synced to the CMS).
 * SecureStore.getItem is synchronous, so the first render already has the saved value.
 * A tiny listener set keeps every screen in step when Settings changes a value.
 */
export type PreferenceKey = "idCheck";

/** Defaults when nothing is saved. ID Check starts OFF (the adviser turns it on in Settings). */
const DEFAULTS: Record<PreferenceKey, boolean> = { idCheck: false };

const storageKey = (key: PreferenceKey, userId: string) => `${APP_SCHEME}_pref_${key}_${userId.replace(/[^A-Za-z0-9._-]/g, "_")}`;

const listeners = new Set<() => void>();
const cache = new Map<string, boolean>();

function read(key: PreferenceKey, userId: string): boolean {
  const k = storageKey(key, userId);
  if (cache.has(k)) return cache.get(k)!;
  let value = DEFAULTS[key];
  try {
    const raw = SecureStore.getItem(k);
    if (raw === "1" || raw === "0") value = raw === "1";
  } catch {
    // keep the default
  }
  cache.set(k, value);
  return value;
}

function write(key: PreferenceKey, userId: string, value: boolean) {
  const k = storageKey(key, userId);
  cache.set(k, value);
  listeners.forEach((l) => l());
  void SecureStore.setItemAsync(k, value ? "1" : "0").catch(() => {});
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** `[value, setValue]` for a boolean preference of the signed-in user (default when signed out). */
export function usePreference(key: PreferenceKey, userId: string | null | undefined): [boolean, (value: boolean) => void] {
  const value = React.useSyncExternalStore(subscribe, () => (userId ? read(key, userId) : DEFAULTS[key]));
  const set = React.useCallback((next: boolean) => {
    if (userId) write(key, userId, next);
  }, [key, userId]);
  return [value, set];
}
