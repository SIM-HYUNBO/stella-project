"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Clock3, Check, X, Plus } from "lucide-react";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/app/firebase";
import { apiFetch } from "@/lib/api-fetch";
import type { Appointment, AppointmentContext, Attendance } from "@/lib/appointments";
import OverlayPortal from "@/components/OverlayPortal";

async function request(body: object) {
  const r = await apiFetch("/api/appointments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json(); if (!r.ok) throw Error(data.error || "약속을 처리하지 못했어."); return data;
}
const label: Record<Attendance, string> = { pending: "대기", going: "참석", declined: "불참" };

export function AppointmentCard({ id }: { id: string }) {
  const [item, setItem] = useState<Appointment | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const locked = useRef(false);
  useEffect(() => {
    setLoaded(false); setError(""); setItem(null);
    return onSnapshot(doc(db, "appointments", id), snap => { setItem(snap.exists() ? snap.data() as Appointment : null); setLoaded(true); }, () => { setLoaded(true); setError("약속을 불러오지 못했어."); });
  }, [id]);
  const act = async (action: "respond" | "cancel", response?: Attendance) => {
    if (locked.current || !item) return;
    if (action === "cancel" && !window.confirm("약속을 취소할까? 참석자의 캘린더에서도 삭제돼.")) return;
    locked.current = true; setBusy(true); setError("");
    try { await request({ id, action, response }); } catch (e) { setError(e instanceof Error ? e.message : "다시 시도해 줘."); }
    finally { locked.current = false; setBusy(false); }
  };
  if (!item) return <div className="rounded-2xl bg-sky-50 p-4 text-xs text-slate-500">{error || (loaded ? "약속이 없거나 볼 수 없어." : "약속 불러오는 중…")}</div>;
  const uid = auth.currentUser?.uid || "", cancelled = item.status === "cancelled";
  const going = Object.values(item.responses).filter(value => value === "going").length;
  return <section onClick={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()} onContextMenu={e => e.stopPropagation()} className="w-[280px] max-w-full overflow-hidden rounded-[24px] border border-white bg-white text-left text-slate-800 shadow-[0_8px_28px_-12px_rgba(14,116,144,.3)]">
    <div className="flex items-center justify-between bg-gradient-to-r from-amber-100 via-sky-50 to-sky-200 px-4 py-3"><span className="flex items-center gap-2 text-[11px] font-bold tracking-widest text-sky-800"><CalendarDays size={17}/> OUR LITTLE PLAN</span><span className="text-[11px] text-sky-800">{cancelled ? "취소됨" : `참석 ${going}명`}</span></div>
    <div className="space-y-3 p-4"><h3 className={`break-words text-base font-bold ${cancelled ? "line-through opacity-50" : ""}`}>{item.title}</h3>
      <p className="flex items-center gap-2 text-sm"><CalendarDays size={15} className="shrink-0 text-sky-500"/>{item.date.replaceAll("-", ".")}</p>
      <p className="flex items-center gap-2 text-xs text-slate-500"><Clock3 size={15} className="shrink-0 text-sky-500"/>{item.startTime}–{item.endTime} · 한국 시간</p>
      {item.location && <p className="flex items-start gap-2 break-words text-xs text-slate-500"><MapPin size={15} className="shrink-0 text-sky-500"/>{item.location}</p>}
      <details className="text-xs text-slate-500"><summary className="cursor-pointer">참석 응답 · {item.participantUids.length}명</summary><div className="mt-2 max-h-32 space-y-1 overflow-y-auto">{item.participantUids.map(member => <p key={member} className="flex justify-between gap-2"><span className="truncate">{item.names[member]}</span><span className="shrink-0">{label[item.responses[member] || "pending"]}</span></p>)}</div></details>
      {!cancelled && item.participantUids.includes(uid) && <div className="grid grid-cols-2 gap-2">{(["going", "declined"] as const).map(response => <button key={response} disabled={busy} aria-pressed={item.responses[uid] === response} onClick={() => void act("respond", response)} className={`flex items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-xs font-semibold disabled:opacity-50 ${item.responses[uid] === response ? "bg-sky-500 text-white" : "bg-sky-50 text-sky-800"}`}>{response === "going" ? <Check size={14}/> : <X size={14}/>} {label[response]}</button>)}</div>}
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      {!cancelled && item.responses[uid] === "going" && <Link href={`/calendar?date=${item.date}`} className="block text-center text-xs text-sky-700 underline underline-offset-4">내 캘린더에서 보기</Link>}
      {!cancelled && item.creatorUid === uid && <button disabled={busy} onClick={() => void act("cancel")} className="w-full pt-1 text-center text-[11px] text-slate-400">약속 취소</button>}
    </div>
  </section>;
}

export function AppointmentLauncher({ context, onOpen }: { context: AppointmentContext; onOpen?: () => void }) {
  const [open, setOpen] = useState(false), [title, setTitle] = useState(""), [date, setDate] = useState(""), [startTime, setStart] = useState("18:00"), [endTime, setEnd] = useState("19:00"), [location, setLocation] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const draft = useRef(""), locked = useRef(false);
  const launch = () => {
    setDate(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + 86400000)));
    draft.current = crypto.randomUUID(); setTitle(""); setLocation(""); setError(""); setOpen(true);
    // The launcher lives in the + menu; keep it mounted while its dialog is open.
  };
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (locked.current) return;
    locked.current = true; setBusy(true); setError("");
    try {
      const result = await request({ id: draft.current, action: "create", context, title, date, startTime, endTime, location });
      setOpen(false); onOpen?.();
      if (result.created) for (let offset = 0; offset < result.toNicknames.length; offset += 50) {
        void apiFetch("/api/fcm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ toNicknames: result.toNicknames.slice(offset, offset + 50), message: `📅 ${title.trim()} · 새 약속이 도착했어요`, url: result.sourceUrl }) }).catch(() => {});
      }
    } catch (e) { setError(e instanceof Error ? e.message : "약속을 보내지 못했어."); }
    finally { locked.current = false; setBusy(false); }
  };
  const close = () => { if (!busy) { setOpen(false); onOpen?.(); } };
  return <>
    <button type="button" onMouseDown={e => e.preventDefault()} onClick={launch} className="flex flex-col items-center rounded-[14px] border border-sky-200 bg-white text-sky-600"><CalendarDays size={20}/><span className="text-[11px] font-bold">약속 잡기</span></button>
    {open && <OverlayPortal><div className="fixed inset-0 z-[1000] flex items-end justify-center bg-sky-950/25 p-3 backdrop-blur-sm sm:items-center" onClick={close}><form role="dialog" aria-modal="true" aria-label="약속 잡기" onSubmit={send} onClick={e => e.stopPropagation()} className="jelly-panel max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-[28px] bg-white p-6 text-slate-800" style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}>
      <div className="flex items-center justify-between"><div><p className="text-[10px] font-bold tracking-widest text-sky-600">LET’S MAKE A PLAN</p><h2 className="mt-1 text-xl font-bold">우리 언제 만날까?</h2></div><button type="button" aria-label="닫기" disabled={busy} onClick={close}><X size={20}/></button></div>
      <label className="block text-xs text-slate-500">약속 이름<input autoFocus required maxLength={80} disabled={busy} value={title} onChange={e => setTitle(e.target.value)} placeholder="같이 저녁 먹자" className="jelly-input mt-1 w-full rounded-xl bg-white p-3 text-sm text-slate-800"/></label>
      <label className="block text-xs text-slate-500">날짜<input required type="date" disabled={busy} value={date} onChange={e => setDate(e.target.value)} className="jelly-input mt-1 w-full rounded-xl bg-white p-3 text-sm text-slate-800"/></label>
      <div className="grid grid-cols-2 gap-3"><label className="text-xs text-slate-500">시작<input type="time" required disabled={busy} value={startTime} onChange={e => setStart(e.target.value)} className="jelly-input mt-1 w-full rounded-xl bg-white p-3 text-sm text-slate-800"/></label><label className="text-xs text-slate-500">종료<input type="time" required disabled={busy} value={endTime} onChange={e => setEnd(e.target.value)} className="jelly-input mt-1 w-full rounded-xl bg-white p-3 text-sm text-slate-800"/></label></div>
      <label className="block text-xs text-slate-500">장소 · 선택<input maxLength={160} disabled={busy} value={location} onChange={e => setLocation(e.target.value)} placeholder="만날 장소를 적어 줘" className="jelly-input mt-1 w-full rounded-xl bg-white p-3 text-sm text-slate-800"/></label>
      <p className="text-[11px] leading-relaxed text-slate-400">한국 시간 기준이야. 만든 사람과 참석을 고른 사람의 캘린더에 저장돼. 응답은 나중에 바꿀 수 있어.</p>
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      <button disabled={busy || !title.trim()} className="jelly-control w-full rounded-2xl bg-sky-500 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "약속 보내는 중…" : <span className="flex items-center justify-center gap-2"><Plus size={17}/>약속 보내기</span>}</button>
    </form></div></OverlayPortal>}
  </>;
}
