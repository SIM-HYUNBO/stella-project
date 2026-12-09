"use client";

import { useMemo, useState } from "react";

type Message = { id: string; role: "user" | "assistant"; content: string };
type Turn = { id: string; question: string; answer?: string };

export function aiMessageAnchor(id: string) {
  return `robot-message-${id}`;
}

export default function AIMessageNavigator({ messages, onJump }: { messages: Message[]; onJump: (id: string) => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const turns = useMemo(() => {
    const list: Turn[] = [];
    for (const message of messages) {
      if (message.role === "user") {
        list.push({ id: message.id, question: message.content });
      } else {
        const turn = list[list.length - 1];
        if (turn && turn.answer === undefined) turn.answer = message.content;
      }
    }
    return list;
  }, [messages]);
  const active = turns.find(turn => turn.id === preview);
  if (!turns.length) return null;

  return (
    <nav aria-label="대화 속 메시지 이동" className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center pr-1">
      <div className="pointer-events-auto flex max-h-[70%] flex-col overflow-y-auto overscroll-contain [scrollbar-width:none]">
        {turns.map((turn, index) => (
          <button
            key={turn.id}
            type="button"
            aria-label={`${index + 1}번째 메시지로 이동`}
            aria-controls={aiMessageAnchor(turn.id)}
            onPointerEnter={event => { if (event.pointerType === "mouse") setPreview(turn.id); }}
            onPointerLeave={() => setPreview(null)}
            onFocus={event => { if (event.currentTarget.matches(":focus-visible")) setPreview(turn.id); }}
            onBlur={() => setPreview(null)}
            onClick={() => { setPreview(null); onJump(turn.id); }}
            className="group relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600"
          >
            <span aria-hidden="true" className="relative -mt-0.5 inline-flex min-h-5 min-w-5 items-center justify-center rounded-[7px] border border-sky-200 bg-white px-0.5 text-[9px] font-semibold tabular-nums text-sky-800 after:absolute after:-bottom-[3px] after:left-1.5 after:h-1 after:w-1 after:rotate-45 after:border-b after:border-r after:border-sky-200 after:bg-white group-hover:border-sky-400 group-hover:bg-sky-50 group-hover:after:border-sky-400 group-hover:after:bg-sky-50 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-200 dark:after:border-sky-700 dark:after:bg-slate-900">
              {index + 1}
            </span>
          </button>
        ))}
      </div>
      {active && (
        <div className="absolute right-10 top-1/2 w-64 max-w-[calc(100vw-4rem)] -translate-y-1/2 space-y-2 rounded-2xl border border-sky-100 bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          <p className="truncate"><span className="mr-2 font-semibold text-sky-700 dark:text-sky-300">나</span>{active.question}</p>
          <p className="truncate"><span className="mr-2 font-semibold text-sky-700 dark:text-sky-300">AI</span>{active.answer || "아직 답변이 없어"}</p>
        </div>
      )}
    </nav>
  );
}
