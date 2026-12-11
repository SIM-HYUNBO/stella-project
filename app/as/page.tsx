"use client";
import { Brain as UiBrain } from "lucide-react";


import { ChevronLeft as BackIcon } from "lucide-react";
import { navigateBack } from "@/lib/back-navigation";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function AISettingsPage() {
  const [enabled, setEnabled] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setEnabled(localStorage.getItem("ai_summary") === "true");
  }, []);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    localStorage.setItem("ai_summary", String(next));
  };

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="fixed inset-0 bg-gray-50" />
      <div className="relative z-10">
        <div className="flex items-center min-h-14 px-4 bg-white sticky top-0 z-20" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <button aria-label="뒤로가기" onClick={() => navigateBack(router)} className="jelly-control w-9 h-9 flex items-center justify-center rounded-xl bg-sky-50 text-sky-600 font-bold text-lg mr-3"><BackIcon aria-hidden="true" size={20} strokeWidth={1.8} className="inline-block shrink-0 align-middle" /></button>
          <span className="font-black text-slate-800 text-base"><UiBrain aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> AI 요약</span>
        </div>
        <div className="px-5 pt-6 pb-16 space-y-4">

          {/* 설명 카드 */}
          <div className="jelly-panel rounded-[24px] bg-white px-5 py-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-12 h-12 rounded-xl bg-sky-200 flex items-center justify-center text-2xl"><UiBrain aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></div>
              <p className="font-black text-slate-800 text-base">AI 요약 기능</p>
            </div>
            <p className="text-[#9d7060] text-sm leading-relaxed">
              채팅을 자동으로 요약해주는 기능이에요.<br />
              요약된 내용은 채팅방 상단에 표시되고,<br />
              요약 버튼은 전송 버튼 옆에 위치해요.
            </p>
          </div>

          {/* 토글 */}
          <div className="jelly-panel rounded-[24px] bg-white px-5 py-4 flex items-center justify-between">
            <div>
              <p className="font-black text-slate-800 text-base">AI 요약 사용</p>
              <p className={`text-xs font-semibold mt-0.5 ${enabled ? "text-green-500" : "text-sky-600"}`}>
                {enabled ? "ON · 활성화됨" : "OFF · 비활성화됨"}
              </p>
            </div>
            <button onClick={toggle}
              className={`w-14 h-7 rounded-full transition-all duration-300 flex items-center px-0.5 ${enabled ? "bg-sky-200" : "bg-gray-200"}`}>
              <div className={`w-6 h-6 bg-white rounded-full transition-all duration-300 ${enabled ? "translate-x-7" : "translate-x-0"}`} />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
