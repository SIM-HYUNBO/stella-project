"use client";

import { useEffect, useRef, useState } from "react";
import { doc, writeBatch } from "firebase/firestore";
import { db } from "@/app/firebase";

type Message = { id: string; from: string; type?: string };
const maxSelection = 500;

function storedHidden(key: string): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.filter(id => typeof id === "string") : [];
  } catch { return []; }
}

export function useChatDeleteSelection<T extends Message>(scope: string | undefined, path: string[], messages: T[], nickname: string | null) {
  const [selection, setSelection] = useState<{ scope: string; ids: string[] } | null>(null);
  const [hidden, setHidden] = useState<{ key: string; ids: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const key = scope ? `wagie-hidden-messages:${path[0]}:${scope}` : "";
  useEffect(() => {
    setSelection(null);
    if (!key) return;
    const refresh = () => setHidden({ key, ids: storedHidden(key) });
    refresh();
    const onStorage = (event: StorageEvent) => { if (event.key === key || event.key === null) refresh(); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);
  const active = Boolean(scope && selection?.scope === scope);
  const deleteForEveryone = (message: Message) => Boolean(nickname && message.from === nickname
    && !["appointment", "system", "urgent"].includes(message.type ?? ""));
  const hiddenIds = new Set(hidden?.key === key ? hidden.ids : []);
  const visibleMessages = messages.filter(message => !hiddenIds.has(message.id));
  const eligibleIds = active ? new Set(visibleMessages.map(message => message.id)) : new Set<string>();
  const ids = active ? selection.ids.filter(id => eligibleIds.has(id)) : [];
  const begin = () => {
    if (!scope || active || lock.current) return;
    setError("");
    setSelection({ scope, ids: [] });
  };
  const cancel = () => { if (!lock.current) setSelection(null); };
  const toggle = (id: string) => {
    if (!active || !eligibleIds.has(id) || lock.current) return;
    setSelection(previous => {
      if (!previous || previous.scope !== scope) return previous;
      const next = previous.ids.filter(value => eligibleIds.has(value));
      return { scope, ids: next.includes(id) ? next.filter(value => value !== id) : next.length < maxSelection ? [...next, id] : next };
    });
  };
  const remove = async () => {
    if (!active || !ids.length || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    let hiddenLocally = false;
    try {
      const selected = new Set(ids);
      const items = visibleMessages.filter(message => selected.has(message.id));
      const own = items.filter(deleteForEveryone);
      const local = items.filter(message => !deleteForEveryone(message));
      if (local.length) {
        const next = Array.from(new Set([...storedHidden(key), ...local.map(message => message.id)]));
        localStorage.setItem(key, JSON.stringify(next));
        setHidden({ key, ids: next });
        hiddenLocally = true;
      }
      if (own.length) {
        const batch = writeBatch(db);
        own.forEach(message => batch.delete(doc(db, path[0], ...path.slice(1), message.id)));
        await batch.commit();
      }
      setSelection(null);
    } catch {
      setError(hiddenLocally ? "내 화면의 메시지는 숨겼지만, 보낸 메시지는 삭제하지 못했어요."
        : "선택한 메시지를 지우지 못했어요. 다시 시도해 주세요.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return { active, visibleMessages, deleteForEveryone, ids, busy, error, begin, cancel, toggle, remove };
}

type Selection = ReturnType<typeof useChatDeleteSelection>;

export function MessageDeleteCheckbox({ message, selection }: { message: Message; selection: Selection }) {
  if (!selection.active) return null;
  return (
    <label className="absolute inset-y-0 left-0 flex w-10 cursor-pointer items-center justify-center">
      <input type="checkbox" aria-label={selection.deleteForEveryone(message) ? "보낸 메시지 삭제 대상으로 선택" : "메시지를 내 화면에서 숨기도록 선택"} checked={selection.ids.includes(message.id)}
        disabled={selection.busy || (selection.ids.length >= maxSelection && !selection.ids.includes(message.id))}
        onChange={() => selection.toggle(message.id)} className="h-5 w-5 cursor-pointer accent-sky-700" />
    </label>
  );
}

export function MessageDeleteToolbar({ selection }: { selection: Selection }) {
  if (!selection.active) return null;
  return (
    <div className="shrink-0 border-t border-sky-100 bg-white px-4 py-2 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      {selection.error && <p role="alert" className="pb-1 text-xs text-red-600">{selection.error}</p>}
      <p className="pb-1 text-xs text-slate-600 dark:text-slate-300">받은 메시지는 내 화면에서만 지워져요.</p>
      <div className="flex items-center gap-3">
        <button type="button" onClick={selection.cancel} disabled={selection.busy} className="min-h-10 px-2 text-sm font-medium">취소</button>
        <span role="status" className="flex-1 text-sm">{selection.ids.length}개 선택</span>
        <button type="button" onClick={() => void selection.remove()} disabled={selection.busy || !selection.ids.length}
          className="min-h-10 rounded-xl bg-red-700 px-4 text-sm font-bold text-white disabled:opacity-50">
          {selection.busy ? "삭제 중…" : "선택 삭제"}
        </button>
      </div>
    </div>
  );
}
