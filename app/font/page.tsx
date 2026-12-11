"use client";
import { Heart as UiHeart, Settings as UiSettings } from "lucide-react";


import { ChevronLeft as BackIcon } from "lucide-react";
import { navigateBack } from "@/lib/back-navigation";
import { useRouter } from "next/navigation";
import { useFont } from "../FontContext";

const FONT_OPTIONS = [
  { label: "기본 (Geist)",     value: "var(--font-geist)", preview: "안녕하세요 WAGIE" },
  { label: "Noto Sans KR",     value: "var(--font-noto)",  preview: "안녕하세요 WAGIE" },
  { label: "JetBrains Mono",   value: "var(--font-mono)",  preview: "안녕하세요 WAGIE" },
  { label: "도현",              value: "var(--font-dohyeon)",preview: "안녕하세요 WAGIE" },
  { label: "브러시 감성",       value: "var(--font-brush)", preview: "안녕하세요 WAGIE" },
];

const SIZE_OPTIONS = [
  { label: "작게",     value: 13 },
  { label: "보통",     value: 16 },
  { label: "크게",     value: 19 },
  { label: "아주 크게", value: 22 },
];

export default function FontSettings() {
  const { font, changeFont, fontSize, changeFontSize } = useFont();
  const router = useRouter();

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="fixed inset-0 bg-gray-50" />

      <div className="relative z-10">
        <div className="flex items-center min-h-14 px-4 bg-white sticky top-0 z-20" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <button aria-label="뒤로가기" onClick={() => navigateBack(router)}
            className="jelly-control w-9 h-9 flex items-center justify-center rounded-xl bg-sky-50 text-sky-600 font-bold text-lg mr-3"><BackIcon aria-hidden="true" size={20} strokeWidth={1.8} className="inline-block shrink-0 align-middle" /></button>
          <span className="font-black text-slate-800 text-base"><UiSettings aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> 폰트 설정</span>
        </div>

        <div className="px-5 pt-6 pb-16 space-y-6">

          {/* 글씨 크기 */}
          <div>
            <p className="font-black text-slate-800 text-base px-1 mb-3">글씨 크기</p>
            <div className="grid grid-cols-4 gap-2">
              {SIZE_OPTIONS.map((s) => {
                const isActive = fontSize === s.value;
                return (
                  <button key={s.value} onClick={() => changeFontSize(s.value)}
                    className={`rounded-[16px] py-3 flex flex-col items-center gap-1 border transition-all active:scale-[0.97]
                      ${isActive
                        ? "bg- border-transparent"
                        : "bg-white border-sky-200"
                      }`}>
                    <span style={{ fontSize: s.value }} className={`font-bold leading-none ${isActive ? "text-white" : "text-slate-800"}`}>가</span>
                    <span className={`text-[10px] font-medium ${isActive ? "text-white/80" : "text-sky-600"}`}>{s.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="jelly-panel mt-3 rounded-[14px] bg-white px-4 py-3 text-center text-[#b08060]" style={{ fontSize }}>
              미리보기 — 안녕하세요 WAGIE <UiHeart aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" />
            </div>
          </div>

          {/* 폰트 종류 */}
          <div>
            <p className="font-black text-slate-800 text-base px-1 mb-3">폰트 선택</p>
            <div className="space-y-3">
              {FONT_OPTIONS.map((f) => {
                const isActive = font === f.value;
                return (
                  <button key={f.value} onClick={() => changeFont(f.value)}
                    className={`w-full rounded-[20px] px-5 py-4 flex items-center justify-between transition-all active:scale-[0.98] border
                      ${isActive
                        ? "bg-sky-200 border-transparent"
                        : "bg-white/80 backdrop-blur-sm border-sky-200"
                      }`}>
                    <div className="text-left">
                      <p className={`font-black text-sm ${isActive ? "text-white" : "text-slate-800"}`}>{f.label}</p>
                      <p className={`text-xs mt-0.5 ${isActive ? "text-white/75" : "text-sky-600"}`}
                        style={{ fontFamily: f.value }}>{f.preview}</p>
                    </div>
                    {isActive && <span className="text-white text-lg">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

        </div>
      </div>
    </main>
  );
}
