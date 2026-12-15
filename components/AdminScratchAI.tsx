"use client";

import { useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api-fetch";

export type ScratchModelStatus = { ready: boolean; uploadedAt: number | null };
const endpoint = "/api/admin/scratch-ai";
const control = "rounded-xl bg-sky-300 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-40";

export default function AdminScratchAI({ initial, onModel }: { initial: ScratchModelStatus; onModel: (status: ScratchModelStatus) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<{ question: string; answer: string }[]>([]);
  const [pending, setPending] = useState<"upload" | "ask" | null>(null);
  const [error, setError] = useState("");

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || pending) return;
    setError("");
    if (file.size > 750_000) { setError("750KB 이하의 모델 파일을 올려 줘."); return; }
    setPending("upload");
    try {
      const response = await apiFetch(endpoint, { method: "PUT", headers: { "Content-Type": "application/json" }, body: file });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      onModel(result);
      setMessages([]);
      setFile(null);
    } catch (error) { setError(error instanceof Error ? error.message : "모델을 올리지 못했어."); }
    finally { setPending(null); }
  }

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || pending || !initial.ready) return;
    setPending("ask");
    setError("");
    try {
      const response = await apiFetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: text }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessages(current => [...current, { question: text, answer: result.answer }]);
      setQuestion("");
    } catch (error) { setError(error instanceof Error ? error.message : "질문을 처리하지 못했어."); }
    finally { setPending(null); }
  }

  return <div className="mx-auto max-w-2xl space-y-4">
    <form onSubmit={upload} className="space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-5">
      <h2 className="font-semibold">학습한 모델</h2>
      <p className="text-sm text-slate-300">{initial.ready ? `등록됨 · ${new Date(initial.uploadedAt || 0).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}` : "등록된 모델이 없어."}</p>
      <label className="block text-sm">model.json 파일<input key={initial.uploadedAt ?? "empty"} type="file" accept=".json,application/json" disabled={!!pending} onChange={event => setFile(event.target.files?.[0] ?? null)} className="mt-2 block max-w-full text-sm" /></label>
      <button className={control} disabled={!file || !!pending}>{pending === "upload" ? "올리는 중…" : initial.ready ? "모델 교체" : "모델 등록"}</button>
    </form>
    <section className="space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-5">
      <h2 className="font-semibold">질문으로 시험하기</h2>
      <p className="text-sm text-slate-300">학습에 넣지 않은 질문으로 확인해 봐. 모델은 매번 질문 하나를 읽고 답해.</p>
      <div className="max-h-80 space-y-3 overflow-y-auto" role="log" aria-label="시험 결과">
        {messages.map(({ question, answer }, index) => <div key={index} className="space-y-1 rounded-xl bg-slate-800 p-3 text-sm">
          <p className="whitespace-pre-wrap break-words font-medium text-sky-200">{question}</p>
          <p className="whitespace-pre-wrap break-words">{answer || "모델이 빈 답변을 반환했어."}</p>
        </div>)}
      </div>
      <form onSubmit={ask} className="flex items-end gap-2">
        <label className="min-w-0 flex-1 text-sm">질문<textarea rows={2} maxLength={240} value={question} onChange={event => setQuestion(event.target.value)} disabled={!initial.ready || !!pending} className="mt-1 block w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2" /></label>
        <button className={control} disabled={!initial.ready || !question.trim() || !!pending}>{pending === "ask" ? "생성 중…" : "질문하기"}</button>
      </form>
    </section>
    {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
  </div>;
}
