"use client";

import Link from "next/link";
import { ArrowLeft, Sprout } from "lucide-react";
import { useState, type FormEvent } from "react";
import { EXAMPLE_TRAINING_TEXT, MAX_TRAINING_LENGTH, trainTinyAI } from "@/lib/tiny-ai-trainer";

export default function TrainAIPage() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ before: string; after: string; examples: number } | null>(null);

  function updateText(value: string) {
    setText(value);
    setResult(null);
  }

  function train(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (Array.from(text.trim()).length < 2) return;
    const model = trainTinyAI(text);
    setResult({ before: model.before(), after: model.after(), examples: model.examples });
  }

  return (
    <main className="min-h-dvh bg-[#f7fbff] px-5 pb-24 pt-[max(1.5rem,env(safe-area-inset-top))] text-slate-800 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-2xl">
        <Link href="/robot" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <ArrowLeft size={18} aria-hidden="true" /> 와기 AI
        </Link>
        <div className="mb-7 mt-5">
          <div className="mb-3 inline-flex rounded-xl bg-emerald-100 p-3 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            <Sprout size={24} aria-hidden="true" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">내가 키우는 AI</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">내가 쓴 글로 다음 글자를 예측하는 작은 AI를 키워 봐.</p>
        </div>

        <form onSubmit={train} className="rounded-3xl border border-sky-100 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between gap-3">
            <label htmlFor="training-text" className="font-semibold">학습할 글</label>
            <button type="button" onClick={() => updateText(EXAMPLE_TRAINING_TEXT)} className="min-h-10 px-2 text-sm font-semibold text-sky-700 dark:text-sky-300">예시 넣기</button>
          </div>
          <textarea id="training-text" value={text} onChange={event => updateText(event.target.value)}
            maxLength={MAX_TRAINING_LENGTH} rows={6} aria-describedby="training-privacy"
            placeholder="AI에게 보여주고 싶은 글을 적어 줘."
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3 text-base outline-sky-500 dark:border-slate-700 dark:bg-slate-950" />
          <p id="training-privacy" className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">글과 학습 결과는 기기에서 처리돼. 페이지를 닫으면 사라져.</p>
          <button type="submit" disabled={Array.from(text.trim()).length < 2}
            className="mt-4 min-h-11 w-full rounded-xl bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-800 disabled:opacity-50">
            학습 시작
          </button>
        </form>

        <section aria-live="polite" aria-atomic="true">
          {result && (
            <div className="mt-6">
              <h2 className="text-lg font-bold">학습 전후 비교</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">글자 연결 {result.examples.toLocaleString("ko-KR")}개를 배웠어.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {([["학습 전", result.before], ["학습 후", result.after]] as const).map(([label, output]) => (
                  <div key={label} className="rounded-2xl border border-sky-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="text-sm font-bold">{label}</h3>
                    <p className="mt-2 whitespace-pre-wrap break-all text-sm leading-6">{output}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
