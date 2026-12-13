"use client";

import Link from "next/link";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { watchAuthState } from "@/app/authService";
import StudyMathText from "@/components/StudyMathText";
import { apiFetch } from "@/lib/api-fetch";
import { readAIStream } from "@/lib/ai-stream";
import { parsePracticeGrades, type PracticeQuestion } from "@/lib/study-practice";

type Note = PracticeQuestion & { id: string; topic: string; feedback: string; answer: string; resolved: boolean };

export default function MistakesPage() {
  const [uid, setUid] = useState<string | null | undefined>();
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const request = useRef<AbortController | null>(null);

  useEffect(() => watchAuthState(user => setUid(user?.uid ?? null)), []);
  useEffect(() => {
    if (!uid) return;
    const controller = new AbortController();
    request.current = controller;
    setNotes(null);
    setError("");
    void (async () => {
      try {
        const response = await apiFetch("/api/study-mistakes", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted) setNotes(data.notes);
      } catch {
        if (!controller.signal.aborted) setError("오답 노트를 불러오지 못했어.");
      }
    })();
    return () => { controller.abort(); request.current = null; };
  }, [uid, reload]);

  return <main className="min-h-dvh bg-[#edf4f0] dark:bg-slate-900 px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))] text-[#183633] dark:text-slate-100 sm:px-8">
    <div className="mx-auto max-w-3xl">
      <Link href="/studyai/practice" className="mb-4 inline-flex min-h-10 items-center gap-2 text-sm font-bold"><ArrowLeft size={17} aria-hidden="true" />풀어보기</Link>
      <header className="rounded-[28px] bg-[radial-gradient(ellipse_at_top_right,#326d60,#102f32_70%)] p-7 text-white shadow-lg sm:p-10">
        <h1 className="text-4xl font-bold tracking-tight">오답 노트</h1>
        {notes && uid && <p className="mt-3 text-sm text-emerald-100">다시 풀 문제 {notes.filter(note => !note.resolved).length}개 · 복습 완료 {notes.filter(note => note.resolved).length}개</p>}
      </header>
      <div className="mt-5 space-y-4">
        {uid === null ? <p>로그인하면 내 오답을 볼 수 있어. <Link href="/login" className="font-bold underline">로그인</Link></p>
          : error ? <p role="alert">{error} <button type="button" className="font-bold underline" onClick={() => setReload(value => value + 1)}>다시 불러오기</button></p>
          : !notes ? <p role="status">오답을 불러오는 중…</p>
          : notes.length === 0 ? <p className="rounded-2xl bg-white p-5">아직 저장된 오답이 없어. 풀어보기에서 채점하면 틀린 문제가 여기에 쌓여.</p>
          : notes.map(note => <MistakeCard key={note.id} note={note} signal={request.current?.signal} onResolved={() => setNotes(current => current?.map(item => item.id === note.id ? { ...item, resolved: true } : item) ?? null)} />)}
      </div>
    </div>
  </main>;
}

function MistakeCard({ note, signal, onResolved }: { note: Note; signal?: AbortSignal; onResolved: () => void }) {
  const [open, setOpen] = useState(false);
  const [work, setWork] = useState("");
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function check() {
    if (!answer.trim() || lock.current) return;
    lock.current = true;
    setBusy(true);
    setFeedback("");
    try {
      const problem = { question: note.question, ...(note.table && { table: note.table }) };
      const response = await apiFetch("/api/ai", {
        method: "POST", signal, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "study", practice: "grade", messages: [{ role: "user", content: JSON.stringify([{ number: 1, ...problem, work: work.trim(), final: answer.trim() }]) }] }),
      });
      if (!response.ok || !response.body) throw new Error("채점하지 못했어. 다시 시도해 줘.");
      const [result] = parsePracticeGrades(await readAIStream(response.body, () => {}), [1]);
      if (signal?.aborted) return;
      setFeedback(result.feedback);
      if (result.result === "correct") {
        const save = await apiFetch("/api/study-mistakes", {
          method: "POST", signal, headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: [{ ...problem, ...result }] }),
        });
        if (!save.ok) { setFeedback(result.feedback + "\n복습 완료 상태를 저장하지 못했어."); return; }
        onResolved();
      }
    } catch (error) { if (!signal?.aborted) setFeedback(error instanceof Error ? error.message : "채점하지 못했어."); }
    finally { lock.current = false; setBusy(false); }
  }

  return <article className="rounded-3xl border border-emerald-100 dark:border-slate-700 bg-white p-5 shadow-sm sm:p-7">
    <div className="flex items-center justify-between gap-3 text-xs font-bold text-emerald-800 dark:text-emerald-200"><span>{note.topic}</span>{note.resolved && <span className="rounded-full bg-emerald-100 px-3 py-1">복습 완료</span>}</div>
    <div className="mt-3 whitespace-pre-wrap text-lg font-semibold leading-relaxed"><StudyMathText text={note.question} /></div>
    {note.table && <div className="mt-3 overflow-x-auto rounded-xl border border-emerald-100 dark:border-slate-700"><table className="w-full text-left text-sm">
      <thead className="bg-emerald-50 dark:bg-emerald-950/60"><tr>{note.table.headers.map((cell, i) => <th scope="col" key={i} className="px-3 py-2"><StudyMathText text={cell} /></th>)}</tr></thead>
      <tbody>{note.table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className="border-t border-emerald-100 dark:border-slate-700 px-3 py-2"><StudyMathText text={cell} /></td>)}</tr>)}</tbody>
    </table></div>}
    {!note.resolved && <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-bold text-white"><RotateCcw size={15} aria-hidden="true" />{open ? "닫기" : "다시 풀기"}</button>}
    {open && !note.resolved && <form className="mt-4 grid gap-3" onSubmit={event => { event.preventDefault(); void check(); }}>
      <label className="grid gap-1 text-sm font-semibold">풀이 과정<textarea value={work} maxLength={3000} disabled={busy} onChange={event => setWork(event.target.value)} className="rounded-xl border border-emerald-200 p-3" /></label>
      <label className="grid gap-1 text-sm font-semibold">최종 답<input value={answer} maxLength={1000} required disabled={busy} onChange={event => setAnswer(event.target.value)} className="rounded-xl border border-emerald-200 p-3" /></label>
      <button disabled={busy || !answer.trim()} className="w-fit rounded-xl bg-emerald-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? "채점 중…" : "채점하기"}</button>
    </form>}
    {feedback && <div role="status" className="mt-4 whitespace-pre-wrap rounded-xl bg-emerald-50 dark:bg-emerald-950/60 p-3 text-sm"><StudyMathText text={feedback} /></div>}
    <details className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">이전 답과 AI 피드백</summary>
      {note.answer && <p className="mt-2"><strong>내 답</strong> <StudyMathText text={note.answer} /></p>}
      <div className="mt-2 whitespace-pre-wrap"><StudyMathText text={note.feedback} /></div>
    </details>
  </article>;
}
