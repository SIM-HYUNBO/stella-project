"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { BookOpen, Bot, CalendarDays, ChevronRight, ClipboardList, Coins, Crown, Headphones, ListTodo, MessageCircle, Minus, NotebookPen, Pencil, Plus, Users } from "lucide-react";
import panels from "@/app/home/home-panels.module.css";

const choices = [
  { id: "events", label: "와기 이벤트", href: "/events", Icon: Crown, description: "채팅의 왕 · 12/1 ~ 12/10" },
  { id: "meeting", label: "회의방", href: "/meetingroom", Icon: ClipboardList, description: "주제 고정 · 긴급회의 알림" },
  { id: "contact", label: "Q&A방", href: "/tools/contact", Icon: Headphones, description: "궁금한 점을 남겨보세요" },
  { id: "ai", label: "와기 AI", href: "/robot", Icon: Bot, description: "궁금한 걸 물어봐요" },
  { id: "study", label: "학습하기", href: "/studyai", Icon: BookOpen, description: "질문하고 직접 풀어봐요" },
  { id: "diary", label: "다이어리", href: "/diary", Icon: NotebookPen, description: "오늘을 기록해요" },
  { id: "points", label: "포인트 상점", href: "/points", Icon: Coins, description: "포인트로 와기를 꾸며요" },
  { id: "calendar", label: "캘린더", href: "/calendar", Icon: CalendarDays, description: "일정을 한눈에 봐요" },
  { id: "planner", label: "플래너", href: "/planner", Icon: ListTodo, description: "할 일을 정리해요" },
  { id: "chat", label: "1:1 채팅", href: "/avatar", Icon: MessageCircle, description: "친구와 둘이 대화해요" },
  { id: "group", label: "단체채팅", href: "/groupchat", Icon: Users, description: "여러 친구와 함께 대화해요" },
  { id: "friends", label: "친구", href: "/friendmenu", Icon: Users, description: "친구를 찾고 추가해요" },
] as const;

type Shortcut = typeof choices[number];
type ShortcutId = Shortcut["id"];
const maxShortcuts = 6;
const storageKey = "wagie-home-menu";
const legacyKey = "wagie-home-shortcuts";
const defaultMenu: ShortcutId[] = ["events", "diary", "meeting", "contact"];
const catalog = new Map<ShortcutId, Shortcut>(choices.map(choice => [choice.id, choice]));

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
  const listRef = useRef<HTMLUListElement>(null);
  const hold = useRef<{ id: ShortcutId; pointerId: number; x: number; y: number; active: boolean; timer: number } | null>(null);
  const [dragging, setDragging] = useState<ShortcutId | null>(null);

  useEffect(() => () => {
    if (hold.current) window.clearTimeout(hold.current.timer);
  }, []);

  useEffect(() => {
    const refresh = () => setSaved(loadShortcuts());
    refresh();
    const sync = (event: StorageEvent) => { if (event.key === storageKey || event.key === null) refresh(); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function move(id: ShortcutId, target: number) {
    setDraft(current => {
      if (!current || target < 0 || target >= current.length) return current;
      const index = current.indexOf(id);
      if (index === -1 || index === target) return current;
      const next = [...current];
      next.splice(index, 1);
      next.splice(target, 0, id);
      return next;
    });
  }

  function endHold() {
    const gesture = hold.current;
    if (!gesture) return;
    window.clearTimeout(gesture.timer);
    hold.current = null;
    setDragging(null);
    if (listRef.current?.hasPointerCapture(gesture.pointerId)) {
      listRef.current.releasePointerCapture(gesture.pointerId);
    }
  }

  function startHold(id: ShortcutId, event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || hold.current || !listRef.current) return;
    const list = listRef.current;
    list.setPointerCapture(event.pointerId);
    const gesture = {
      id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, active: false,
      timer: window.setTimeout(() => {
        if (hold.current === gesture) {
          gesture.active = true;
          setDragging(id);
        }
      }, 320),
    };
    hold.current = gesture;
  }

  function dragTo(event: PointerEvent<HTMLUListElement>) {
    const gesture = hold.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (!gesture.active) {
      if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) > 10) endHold();
      return;
    }
    const items = Array.from(event.currentTarget.children);
    const target = items.findIndex(item => {
      const { top, bottom } = item.getBoundingClientRect();
      return event.clientY >= top && event.clientY < bottom;
    });
    if (target !== -1) move(gesture.id, target);
  }

  function save() {
    if (!draft) return;
    endHold();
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
          onClick={() => { endHold(); setDraft(draft ? null : [...menu]); setError(false); }}
          className="grid size-9 place-items-center rounded-full text-sky-700 transition hover:bg-sky-100 focus-visible:ring-2 focus-visible:ring-sky-500 dark:hover:bg-slate-700">
          <Pencil size={17} aria-hidden="true" />
        </button>
      </div>
      {visible.length > 0 && (
        <ul ref={listRef} className="space-y-3" aria-label={draft ? "메뉴 순서" : undefined}
          onPointerMove={dragTo} onPointerUp={endHold} onPointerCancel={endHold} onLostPointerCapture={endHold}>
          {visible.map((id, index) => {
            const item = catalog.get(id)!;
            const { href, label, Icon } = item;
            const tile = `${panels.panel} ${panels.menu} wagie-palette-menu-card`;
            const content = (
              <span className="flex items-center gap-4 px-6 py-4">
                <span className={`${panels.menuIcon} wagie-palette-menu-icon grid size-12 place-items-center rounded-2xl text-sky-600`}><Icon size={23} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block text-base font-black text-slate-800">{label}</span>
                  <span className="wagie-palette-menu-detail block text-sm text-sky-600">{item.description}</span>
                </span>
                {!draft && <ChevronRight size={22} className="wagie-palette-menu-detail shrink-0 text-sky-400" aria-hidden="true" />}
              </span>
            );
            return (
              <li key={id}>
                {draft ? (
                  <div className={`${panels.panel} wagie-palette-menu-card relative rounded-[28px] pr-10 ${dragging === id ? "ring-2 ring-sky-400" : ""}`}>
                    <button type="button" aria-label={`${label} 순서 변경`}
                      className="block w-full touch-none select-none rounded-[28px] text-left focus-visible:ring-2 focus-visible:ring-sky-500"
                      style={{ cursor: dragging === id ? "grabbing" : "grab", WebkitTouchCallout: "none" }}
                      onContextMenu={event => event.preventDefault()}
                      onPointerDown={event => startHold(id, event)}
                      onKeyDown={event => {
                        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                        event.preventDefault();
                        move(id, index + (event.key === "ArrowUp" ? -1 : 1));
                      }}>
                      {content}
                    </button>
                    <div className="absolute inset-y-0 right-2 flex items-center">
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
          <p className="text-xs text-slate-500">메뉴를 꾹 눌러 끌면 순서를 바꿀 수 있어. <span role="status">{draft.length}/{maxShortcuts}개</span></p>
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
