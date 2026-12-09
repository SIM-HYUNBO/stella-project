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
            onClick={event => {
              const input = event.nativeEvent;
              const canPreview = window.matchMedia("(any-hover: hover)").matches
                && !("pointerType" in input && input.pointerType === "touch");
              setPreview(current => canPreview && current !== turn.id ? turn.id : null);
              onJump(turn.id);
            }}
            className="group relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600"
          >
            <span
              aria-hidden="true"
              className={`relative -mt-0.5 h-3 w-4 rounded-[5px] border border-current after:absolute after:-bottom-[3px] after:left-1 after:size-1 after:rotate-45 after:border-b after:border-r after:border-current after:bg-inherit ${active?.id === turn.id ? "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300" : "bg-white text-slate-400 group-hover:text-sky-600 dark:bg-slate-900 dark:text-slate-400 dark:group-hover:text-sky-300"}`}
            />
          </button>
        ))}
      </div>
      {active && (
        <div className="pointer-events-auto absolute right-10 top-1/2 w-64 max-w-[calc(100vw-4rem)] -translate-y-1/2 space-y-2 rounded-2xl border border-sky-100 bg-white p-3 pr-9 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          <button type="button" onClick={() => setPreview(null)} aria-label="미리보기 닫기" className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full text-base hover:bg-slate-100 dark:hover:bg-slate-800">×</button>
          <p className="truncate"><span className="mr-2 font-semibold text-sky-700 dark:text-sky-300">나</span>{active.question}</p>
          <p className="truncate"><span className="mr-2 font-semibold text-sky-700 dark:text-sky-300">AI</span>{active.answer || "아직 답변이 없어"}</p>
        </div>
      )}
    </nav>
  );
}
