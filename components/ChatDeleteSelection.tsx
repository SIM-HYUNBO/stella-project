"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { doc, writeBatch } from "firebase/firestore";
import { db } from "@/app/firebase";
import { Check, Trash2 } from "lucide-react";
import styles from "./chat-jelly.module.css";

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

export function MessageDeleteCheckbox({ message, selection, accent }: {
  message: Message; selection: Selection; accent: { from: string; to: string; ring: string };
}) {
  if (!selection.active) return null;
  return (
    <label className="absolute inset-y-0 left-0 flex w-10 cursor-pointer items-center justify-center"
      style={{ "--chat-check-from": accent.from, "--chat-check-to": accent.to, "--chat-check-ring": accent.ring } as CSSProperties}>
      <input type="checkbox" aria-label={selection.deleteForEveryone(message) ? "보낸 메시지 삭제 대상으로 선택" : "메시지를 내 화면에서 숨기도록 선택"} checked={selection.ids.includes(message.id)}
        disabled={selection.busy || (selection.ids.length >= maxSelection && !selection.ids.includes(message.id))}
        onChange={() => selection.toggle(message.id)} className={`sr-only ${styles.checkbox}`} />
      <span aria-hidden="true" className={styles.dot}><Check size={15} strokeWidth={3} /></span>
    </label>
  );
}

export function MessageDeleteToolbar({ selection }: { selection: Selection }) {
  if (!selection.active) return null;
  return (
    <div className={`${styles.sheet} mx-3 mb-2 shrink-0 px-4 pb-3 pt-2 text-slate-800`}>
      <div aria-hidden="true" className={`${styles.handle} mx-auto mb-2 h-1 w-8 rounded-full`} />
      {selection.error && <p role="alert" className="pb-1 text-xs text-red-600">{selection.error}</p>}
      <div className="flex items-center gap-2 sm:gap-3">
        <button type="button" onClick={selection.cancel} disabled={selection.busy} className="min-h-10 rounded-full bg-sky-50 px-3 text-sm font-semibold text-slate-700 hover:bg-sky-100">취소</button>
        <div className="min-w-0 flex-1">
          <span role="status" className="text-sm font-bold">{selection.ids.length}개 선택</span>
          <p className="text-[11px] leading-4 text-slate-600">받은 메시지는 내 화면에서만 지워져요.</p>
        </div>
        <button type="button" onClick={() => void selection.remove()} disabled={selection.busy || !selection.ids.length}
          className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-rose-700 px-3 text-sm font-bold text-white shadow-sm hover:bg-rose-800 disabled:bg-rose-100 disabled:text-rose-800">
          <Trash2 size={14} aria-hidden="true" />{selection.busy ? "삭제 중…" : "선택 삭제"}
        </button>
      </div>
    </div>
  );
}
