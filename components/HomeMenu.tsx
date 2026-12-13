"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, BookOpen, Bot, CalendarDays, ChevronRight, ClipboardList, Coins, Crown, Headphones, ListTodo, MessageCircle, Minus, NotebookPen, Pencil, Plus, Users } from "lucide-react";
import panels from "@/app/home/home-panels.module.css";

const choices = [
  { id: "events", label: "와기 이벤트", href: "/events", Icon: Crown, description: "채팅의 왕 · 12/1 ~ 12/10" },
  { id: "meeting", label: "회의방", href: "/meetingroom", Icon: ClipboardList, description: "주제 고정 · 긴급회의 알림" },
  { id: "contact", label: "Q&A방", href: "/tools/contact", Icon: Headphones, description: "궁금한 점을 남겨보세요" },
  { id: "ai", label: "와기 AI", href: "/robot", Icon: Bot },
  { id: "study", label: "학습하기", href: "/studyai", Icon: BookOpen },
  { id: "diary", label: "다이어리", href: "/diary", Icon: NotebookPen, description: "오늘을 기록해요" },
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
const storageKey = "wagie-home-menu";
const legacyKey = "wagie-home-shortcuts";
const defaultMenu: ShortcutId[] = ["events", "diary", "meeting", "contact"];
const catalog = new Map<ShortcutId, Shortcut>(choices.map(choice => [choice.id, choice]));
const iconButton = "grid size-9 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-sky-100 focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-30 dark:text-slate-200 dark:hover:bg-slate-700";

function readIds(raw: string): ShortcutId[] {
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(value.filter((id): id is ShortcutId => typeof id === "string" && catalog.has(id as ShortcutId)))).slice(0, maxShortcuts);
}

function loadShortcuts(): ShortcutId[] {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved !== null) return readIds(saved);
    const previous = readIds(localStorage.getItem(legacyKey) ?? "[]");
    return Array.from(new Set([...previous, ...defaultMenu])).slice(0, maxShortcuts);
  } catch {
    return defaultMenu;
  }
}

export default function HomeMenu() {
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

  const menu = saved ?? defaultMenu;

  const visible = draft ?? menu;

  return (
    <section aria-label="홈 메뉴">
      <div className="mb-1 flex justify-end">
        <button type="button" aria-label={draft ? "메뉴 편집 취소" : "메뉴 편집"}
          aria-expanded={draft !== null}
          onClick={() => { setDraft(draft ? null : [...menu]); setError(false); }}
          className="grid size-9 place-items-center rounded-full text-sky-700 transition hover:bg-sky-100 focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-700">
          <Pencil size={17} aria-hidden="true" />
        </button>
      </div>
      {visible.length > 0 && (
        <ul className="space-y-3" aria-label={draft ? "메뉴 순서" : undefined}>
          {visible.map((id, index) => {
            const item = catalog.get(id)!;
            const { href, label, Icon } = item;
            const tile = `${panels.panel} ${panels.menu}`;
            const content = (
              <div className="flex items-center gap-4 px-6 py-4">
                <span className={`${panels.menuIcon} grid size-12 place-items-center rounded-2xl text-sky-600`}><Icon size={23} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block text-base font-black text-slate-800">{label}</span>
                  {"description" in item && <span className="block text-sm text-sky-600">{item.description}</span>}
                </span>
                {!draft && <ChevronRight size={22} className="shrink-0 text-sky-400" aria-hidden="true" />}
              </div>
            );
            return (
              <li key={id}>
                {draft ? (
                  <div className={panels.panel + " relative rounded-[28px] pr-24"}>
                    {content}
                    <div className="absolute inset-y-0 right-2 flex items-center gap-0.5">
                      <button type="button" aria-label={`${label} 위로`} className={iconButton} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={15} aria-hidden="true" /></button>
                      <button type="button" aria-label={`${label} 아래로`} className={iconButton} disabled={index === draft.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} aria-hidden="true" /></button>
                      <button type="button" aria-label={`${label} 메뉴에서 빼기`}
                        className="grid size-7 shrink-0 place-items-center rounded-full bg-red-100 text-red-700 hover:bg-red-200 focus-visible:ring-2 focus-visible:ring-red-500 dark:bg-red-950 dark:text-red-200 dark:hover:bg-red-900"
                        onClick={() => setDraft(current => current ? current.filter(item => item !== id) : null)}>
                        <Minus size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <Link href={href} className={tile + " focus-visible:ring-2 focus-visible:ring-sky-500"}>{content}</Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {draft && (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-slate-500" role="status">{draft.length}/{maxShortcuts}개 추가됨</p>
          <div className="flex flex-wrap gap-2" aria-label="추가할 기능">
            {choices.filter(({ id }) => !draft.includes(id)).map(({ id, label, Icon }) => (
              <button type="button" key={id} disabled={draft.length >= maxShortcuts}
                onClick={() => setDraft(current => current && current.length < maxShortcuts && !current.includes(id) ? [...current, id] : current)}
                className="inline-flex min-h-9 items-center gap-1 rounded-full border border-sky-100 bg-sky-50 px-3 text-xs font-bold text-sky-700 focus-visible:ring-2 focus-visible:ring-sky-500 disabled:opacity-40">
                <Icon size={14} aria-hidden="true" />{label}<Plus size={13} aria-hidden="true" />
              </button>
            ))}
          </div>
          {error && <p role="alert" className="text-xs text-red-600 dark:text-red-300">이 기기에 저장하지 못했어. 다시 눌러 줘.</p>}
          <div className="flex justify-end">
            <button type="button" onClick={save} className="min-h-10 rounded-xl bg-sky-700 px-4 text-sm font-bold text-white focus-visible:ring-2 focus-visible:ring-sky-400">저장</button>
          </div>
        </div>
      )}
    </section>
  );
}
