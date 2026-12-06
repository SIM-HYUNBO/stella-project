"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Flag, X } from "lucide-react";
import { apiFetch } from "@/lib/api-fetch";
import { REPORT_REASONS } from "@/lib/moderation";
export default function ReportUserButton({ uid, name }: { uid: string; name: string }) {
  const [open, setOpen] = useState(false), [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState(""), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const submit = async () => {
    if (busy) return; setBusy(true); setMessage("");
    try {
      const response = await apiFetch("/api/reports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetUid: uid, reason, details }) });
      const data = await response.json(); if (!response.ok) throw Error(data.error);
      setMessage("신고가 접수됐어. 관리자가 확인할게.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "신고를 접수하지 못했어."); }
    finally { setBusy(false); }
  };
  return <><button type="button" onClick={() => { setMessage(""); setOpen(true); }} className="flex items-center justify-center gap-2 px-4 py-3 text-sm text-red-500"><Flag size={16}/>회원 신고</button>{open && createPortal(<div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 p-5"><section role="dialog" aria-modal="true" aria-labelledby="report-title" className="w-full max-w-sm space-y-4 rounded-3xl border border-white bg-white p-6 shadow-xl"><div className="flex items-center justify-between"><h2 id="report-title" className="font-bold text-slate-800">회원 신고</h2><button aria-label="닫기" disabled={busy} onClick={() => setOpen(false)}><X size={20}/></button></div><p className="text-sm text-slate-600">신고 대상: {name}</p><label className="block text-sm text-slate-700">신고 사유<select className="mt-2 w-full rounded-xl border p-3" value={reason} onChange={e => setReason(e.target.value)}>{REPORT_REASONS.map(item => <option key={item}>{item}</option>)}</select></label><label className="block text-sm text-slate-700">상세 설명 (선택)<textarea className="mt-2 w-full rounded-xl border p-3" maxLength={1000} rows={3} value={details} onChange={e => setDetails(e.target.value)} placeholder="어떤 일이 있었는지 알려 주세요."/></label>{message && <p role="status" className="text-sm text-sky-700">{message}</p>}<button disabled={busy || message.startsWith("신고가 접수")} onClick={() => void submit()} className="w-full rounded-xl bg-sky-500 py-3 font-semibold text-white disabled:opacity-50">{busy ? "접수 중…" : "신고 접수"}</button></section></div>, document.body)}</>;
}
