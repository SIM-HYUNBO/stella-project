"use client";

import { BarChart3, X } from "lucide-react";
import { useRef } from "react";
import { studyWeek, useStudyStats } from "@/lib/study-stats";

function duration(ms: number) {
  const minutes = Math.floor(ms / 60000);
  if (minutes >= 60) return `${Math.floor(minutes / 60)}시간 ${minutes % 60}분`;
  return ms > 0 && minutes === 0 ? "1분 미만" : `${minutes}분`;
}

export default function StudyStatsButton({ uid }: { uid: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stats = useStudyStats(uid);
  const days = studyWeek().map(date => stats.days[date] || 0);
  const max = Math.max(60000, ...days);
  const weekly = days.reduce((total, value) => total + value, 0);
  return <>
    <button type="button" onClick={() => dialog.current?.showModal()} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-sm font-bold text-emerald-900">
      <BarChart3 size={15} aria-hidden="true" />통계
    </button>
    <dialog ref={dialog} aria-labelledby="study-stats-heading" className="m-auto max-h-[90dvh] w-11/12 max-w-md overflow-auto rounded-3xl border border-emerald-100 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/45 sm:p-6">
      <header className="mb-4 flex items-center justify-between gap-3">
        <h2 id="study-stats-heading" className="text-xl font-bold">내 학습 통계</h2>
        <button type="button" aria-label="통계 닫기" onClick={() => dialog.current?.close()} className="grid size-10 place-items-center rounded-full bg-slate-100"><X size={18} aria-hidden="true" /></button>
      </header>
      <dl className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-emerald-50 p-3"><dt className="text-sm font-semibold text-emerald-900">내 정답률</dt><dd className="mt-1 text-xl font-bold">{stats.graded ? `${Math.round(stats.correct / stats.graded * 100)}%` : "—"}</dd><dd className="text-xs text-slate-600">{stats.graded ? `${stats.graded}번 중 ${stats.correct}번 정답` : "채점 기록 없음"}</dd></div>
        <div className="rounded-2xl bg-slate-100 p-3"><dt className="text-sm font-semibold text-slate-800">이번 주 학습 시간</dt><dd className="mt-1 text-xl font-bold">{duration(weekly)}</dd></div>
      </dl>
      <h3 className="mb-3 mt-5 text-sm font-bold">요일별 학습 시간</h3>
      <ul className="grid grid-cols-7 gap-1.5">
        {days.map((time, index) => <li key={index} className="text-center">
          <span className="sr-only">{duration(time)}</span>
          <div aria-hidden="true" className="relative h-24 overflow-hidden rounded-md bg-slate-100">
            <div className="absolute inset-x-0 bottom-0 rounded-t-md bg-emerald-600" style={{ height: time ? `${Math.max(4, time / max * 100)}%` : 0 }} />
          </div>
          <span className="mt-1 block text-xs font-semibold">{"월화수목금토일"[index]}</span>
          <span aria-hidden="true" className="block text-[10px] text-slate-600">{time && time < 60000 ? "<1분" : duration(time)}</span>
        </li>)}
      </ul>
      <p className="mt-4 text-xs leading-5 text-slate-600">한국 시간 기준으로 표시해. 기록은 이 브라우저에 저장돼.</p>
    </dialog>
  </>;
}
