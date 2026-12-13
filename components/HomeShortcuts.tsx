"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, BookOpen, Bot, CalendarDays, Coins, ListTodo, MessageCircle, NotebookPen, Pencil, Plus, Users, X } from "lucide-react";

const choices = [
  { id: "ai", label: "와기 AI", href: "/robot", Icon: Bot },
  { id: "study", label: "학습하기", href: "/studyai", Icon: BookOpen },
  { id: "diary", label: "다이어리", href: "/diary", Icon: NotebookPen },
  { id: "points", label: "포인트 상점", href: "/points", Icon: Coins },
  { id: "calendar", label: "캘린더", href: "/calendar", Icon: CalendarDays },
  { id: "planner", label: "플래너", href: "/planner", Icon: ListTodo },
  { id: "chat", label: "1:1 채팅", href: "/avatar", Icon: MessageCircle },
  { id: "group", label: "단체채팅", href: "/groupchat", Icon: Users },
  { id: "friends", label: "친구", href: "/friendmenu", Icon: Users },
] as const;

type Shortcut = typeof choices[number];
type ShortcutId = Shortcut["id"];
const maxShortcuts = 6;
const storageKey = "wagie-home-shortcuts";
const catalog = new Map<ShortcutId, Shortcut>(choices.map(choice => [choice.id, choice]));
const iconButton = "grid size-9 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-sky-100 focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-30 dark:text-slate-200 dark:hover:bg-slate-700";

function loadShortcuts(): ShortcutId[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(value)) return [];
    return Array.from(new Set(value.filter((id): id is ShortcutId => typeof id === "string" && catalog.has(id as ShortcutId)))).slice(0, maxShortcuts);
  } catch {
    return [];
  }
}

export default function HomeShortcuts() {
  const [saved, setSaved] = useState<ShortcutId[] | null>(null);
  const [draft, setDraft] = useState<ShortcutId[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const refresh = () => setSaved(loadShortcuts());
    refresh();
    const sync = (event: StorageEvent) => { if (event.key === storageKey || event.key === null) refresh(); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function move(index: number, direction: -1 | 1) {
    setDraft(current => {
      const target = index + direction;
      if (!current || target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function save() {
    if (!draft) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft));
      setSaved(draft);
      setDraft(null);
    } catch {
      setError(true);
    }
  }

  if (!saved) return null;

  return (
    <section aria-labelledby="home-shortcut-title" className="rounded-[26px] border border-sky-100 bg-white px-4 py-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 id="home-shortcut-title" className="text-base font-bold text-slate-800">자주 쓰는 기능</h2>
        <button type="button" aria-expanded={draft !== null}
          onClick={() => { setDraft(draft ? null : [...saved]); setError(false); }}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-sky-50 px-3 text-xs font-bold text-sky-700 focus-visible:ring-2 focus-visible:ring-sky-500">
          {draft ? <X size={14} aria-hidden="true" /> : <Pencil size={14} aria-hidden="true" />}
          {draft ? "취소" : "편집"}
        </button>
      </div>
      {draft ? (
        <div className="mt-3 space-y-4">
          <p className="text-xs text-slate-500" role="status">{draft.length}/{maxShortcuts}개 고정</p>
          {draft.length > 0 && <ol aria-label="고정 순서" className="space-y-2">
            {draft.map((id, index) => {
              const { label, Icon } = catalog.get(id)!;
              return <li key={id} className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-2.5 py-1.5">
                <Icon size={17} className="shrink-0 text-sky-600" aria-hidden="true" />
                <span className="min-w-0 flex-1 text-sm font-semibold text-slate-800">{label}</span>
                <button type="button" aria-label={`${label} 위로`} className={iconButton} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" aria-label={`${label} 아래로`} className={iconButton} disabled={index === draft.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} aria-hidden="true" /></button>
                <button type="button" aria-label={`${label} 고정 해제`} className={iconButton} onClick={() => setDraft(current => current ? current.filter(item => item !== id) : null)}><X size={17} aria-hidden="true" /></button>
              </li>;
            })}
          </ol>}
          <div className="flex flex-wrap gap-2">
            {choices.filter(({ id }) => !draft.includes(id)).map(({ id, label, Icon }) => (
              <button type="button" key={id} disabled={draft.length >= maxShortcuts}
                onClick={() => setDraft(current => current && current.length < maxShortcuts && !current.includes(id) ? [...current, id] : current)}
                className="inline-flex min-h-9 items-center gap-1 rounded-full border border-sky-100 bg-sky-50 px-3 text-xs font-bold text-sky-700 focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-40">
                <Icon size={14} aria-hidden="true" />{label}<Plus size={13} aria-hidden="true" />
              </button>
            ))}
          </div>
          {error && <p role="alert" className="text-xs text-red-600 dark:text-red-300">이 기기에 저장하지 못했어. 다시 눌러 줘.</p>}
          <button type="button" onClick={save} className="min-h-10 w-full rounded-xl bg-sky-700 px-4 text-sm font-bold text-white focus-visible:ring-2 focus-visible:ring-sky-400">저장</button>
        </div>
      ) : saved.length ? (
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {saved.map(id => {
            const { href, label, Icon } = catalog.get(id)!;
            return <li key={id}><Link href={href} className="flex min-h-12 items-center gap-2 rounded-xl border border-sky-100 bg-sky-50 px-3 py-2 text-sm font-semibold text-slate-800 transition hover:bg-sky-100 focus-visible:ring-2 focus-visible:ring-sky-500"><Icon size={18} className="shrink-0 text-sky-600" aria-hidden="true" />{label}</Link></li>;
          })}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-500">편집을 눌러 자주 쓰는 기능을 고정해 봐.</p>
      )}
    </section>
  );
}
