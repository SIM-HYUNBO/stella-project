"use client";

import Link from "next/link";
import { ArrowLeft, BarChart3, Clock3, Target } from "lucide-react";
import { useEffect, useState } from "react";
import { watchAuthState } from "@/app/authService";
import { studyWeek, syncStudyStats, type StudyStats } from "@/lib/study-stats";

function duration(ms: number) {
  const minutes = Math.floor(ms / 60000);
  if (minutes >= 60) return `${Math.floor(minutes / 60)}시간 ${minutes % 60}분`;
  return ms > 0 && !minutes ? "1분 미만" : `${minutes}분`;
}

export default function StudyStatsPage() {
  const [uid, setUid] = useState<string | null | undefined>();
  const [entry, setEntry] = useState<{ uid: string; stats: StudyStats } | null>(null);
  const [error, setError] = useState(false);
  const stats = entry?.uid === uid ? entry?.stats : null;

  useEffect(() => watchAuthState(user => setUid(user?.uid ?? null)), []);
  useEffect(() => {
    if (!uid) return;
    const controller = new AbortController();
    let fetching = false;
    const refresh = async () => {
      if (fetching || document.hidden) return;
      fetching = true;
      try {
        const result = await syncStudyStats(uid, true, controller.signal);
        if (!controller.signal.aborted && result) { setEntry({ uid, stats: result }); setError(false); }
      } catch { if (!controller.signal.aborted) setError(true); }
      finally { fetching = false; }
    };
    const timer = window.setInterval(refresh, 25000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    void refresh();
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [uid]);

  const dates = studyWeek();
  const days = dates.map(date => stats?.days[date] || 0);
  const weekly = days.reduce((sum, time) => sum + time, 0);
  const scale = Math.max(60000, ...days);

  return <main className="min-h-dvh bg-[#eef4f1] dark:bg-slate-900 px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))] text-[#183633] dark:text-slate-100 sm:px-8">
    <div className="mx-auto max-w-4xl">
      <Link href="/studyai/practice" className="mb-4 inline-flex min-h-10 items-center gap-2 text-sm font-bold text-emerald-900 dark:text-emerald-200"><ArrowLeft size={17} aria-hidden="true" />풀어보기</Link>
      <header className="flex items-center justify-between gap-4 rounded-[28px] border border-emerald-800 bg-[radial-gradient(ellipse_at_top_right,#285e57,#102f32_69%)] p-6 text-white shadow-lg shadow-emerald-950/15 sm:p-10">
        <div><h1 className="text-3xl font-bold tracking-tight sm:text-5xl">내 학습 통계</h1><p className="mt-3 text-sm font-medium text-emerald-100">{dates[0].slice(5).replace("-", ".")} – {dates[6].slice(5).replace("-", ".")}</p></div>
        <div className="grid size-14 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/10 text-emerald-200 sm:size-20"><BarChart3 size={29} aria-hidden="true" /></div>
      </header>
      {uid === null ? <p className="mt-6">로그인하면 계정의 학습 기록을 볼 수 있어. <Link href="/login" className="font-bold underline">로그인</Link></p>
        : !stats ? <p className="mt-6" role="status">{error ? "학습 기록을 연결하지 못했어. 연결이 복구되면 다시 불러와." : "계정의 학습 기록을 불러오는 중…"}</p>
        : <>
          {error && <p className="mt-4 text-sm text-amber-900" role="status">마지막으로 동기화한 기록을 보여 주고 있어.</p>}
          <dl className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-emerald-100 dark:border-slate-700 bg-white p-4 sm:p-6"><dt className="flex items-center gap-2 text-sm font-semibold text-emerald-900 dark:text-emerald-200"><Target size={17} aria-hidden="true" />내 정답률</dt><dd className="mt-2 text-2xl font-bold sm:text-4xl">{stats.graded ? `${Math.round(stats.correct / stats.graded * 100)}%` : "—"}</dd><dd className="mt-1 text-xs text-slate-600">{stats.graded ? `${stats.graded}번 중 ${stats.correct}번 정답` : "채점 기록 없음"}</dd></div>
            <div className="rounded-2xl border border-emerald-100 dark:border-slate-700 bg-white p-4 sm:p-6"><dt className="flex items-center gap-2 text-sm font-semibold text-emerald-900 dark:text-emerald-200"><Clock3 size={17} aria-hidden="true" />이번 주 학습 시간</dt><dd className="mt-2 text-2xl font-bold sm:text-4xl">{duration(weekly)}</dd></div>
          </dl>
          <section className="mt-4 rounded-3xl border border-emerald-100 dark:border-slate-700 bg-white p-4 shadow-sm sm:p-7">
            <h2 className="mb-5 text-lg font-bold">요일별 학습 시간</h2>
            <ul className="grid grid-cols-7 gap-1.5 sm:gap-5">
              {days.map((time, index) => <li key={dates[index]} className="min-w-0 text-center">
                <div aria-hidden="true" className="relative h-28 overflow-hidden rounded-lg bg-[repeating-linear-gradient(to_top,#e7efec_0_1px,#f2f7f4_1px_25%)] sm:h-44">
                  <div className="absolute inset-x-0 bottom-0 rounded-t-md bg-gradient-to-t from-emerald-800 to-emerald-400" style={{ height: time ? `${Math.max(4, time / scale * 100)}%` : 0 }} />
                </div>
                <span className="mt-2 block text-sm font-bold">{"월화수목금토일"[index]}</span>
                <span className="block text-[10px] leading-tight text-slate-600 sm:text-xs">{time > 0 && time < 60000 ? "<1분" : duration(time)}</span>
              </li>)}
            </ul>
            <p className="mt-5 text-xs text-slate-600">한국 시간 기준 · 로그인한 기기의 기록 합산</p>
          </section>
        </>}
    </div>
  </main>;
}
