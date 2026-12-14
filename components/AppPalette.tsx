"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/app/firebase";
import { apiFetch } from "@/lib/api-fetch";
import { isAppPalette, type AppPalette } from "@/lib/app-palette";

const Context = createContext({ palette: "original" as AppPalette, enabled: false, saving: false,
  save: async (_palette: AppPalette): Promise<void> => {} });

export const useAppPalette = () => useContext(Context);

export function AppPaletteProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<string | null>(null);
  const [palette, setPalette] = useState<AppPalette>("original");
  const [saving, setSaving] = useState(false);
  const writeInProgress = useRef(false);
  const revision = useRef(0);

  useEffect(() => onAuthStateChanged(auth, user => {
    revision.current++;
    setAccount(user?.uid ?? null);
    setPalette("original");
    if (!user) return;
    try {
      const cached = localStorage.getItem(`wagie-app-palette:${user.uid}`);
      if (isAppPalette(cached)) setPalette(cached);
    } catch { /* Account storage works without browser storage. */ }
  }), []);

  useEffect(() => {
    if (!account) return;
    let currentRead: AbortController | undefined;
    async function refresh() {
      if (writeInProgress.current || auth.currentUser?.uid !== account) return;
      currentRead?.abort();
      const read = new AbortController();
      currentRead = read;
      const started = revision.current;
      try {
        const response = await apiFetch("/api/app-palette", { cache: "no-store", signal: read.signal });
        if (!response.ok) return;
        const { palette: selected } = await response.json();
        if (read.signal.aborted || revision.current !== started || auth.currentUser?.uid !== account || !isAppPalette(selected)) return;
        setPalette(selected);
        try { localStorage.setItem(`wagie-app-palette:${account}`, selected); } catch {}
      } catch { /* Keep the last confirmed theme during a temporary connection failure. */ }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    return () => { currentRead?.abort(); window.removeEventListener("focus", refresh); };
  }, [account]);

  useEffect(() => {
    const root = document.documentElement;
    if (palette === "original") delete root.dataset.wagiePalette;
    else root.dataset.wagiePalette = palette;
    return () => { delete root.dataset.wagiePalette; };
  }, [palette]);

  async function save(selected: AppPalette) {
    if (!account || auth.currentUser?.uid !== account || writeInProgress.current) throw new Error();
    writeInProgress.current = true;
    setSaving(true);
    revision.current++;
    try {
      const response = await apiFetch("/api/app-palette", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ palette: selected }) });
      if (!response.ok || auth.currentUser?.uid !== account) throw new Error();
      setPalette(selected);
      try { localStorage.setItem(`wagie-app-palette:${account}`, selected); } catch {}
    } finally {
      writeInProgress.current = false;
      setSaving(false);
    }
  }

  return <Context.Provider value={{ palette, enabled: !!account, saving, save }}>{children}</Context.Provider>;
}
