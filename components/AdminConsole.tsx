"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Activity, BarChart3, ChevronRight, CircleHelp, FlaskConical, Megaphone, Settings, ShieldAlert, Users } from "lucide-react";
import { apiFetch } from "@/lib/api-fetch";
import AdminScratchAI, { type ScratchModelStatus } from "./AdminScratchAI";

const sections = [
  { id: "activity", label: "활동 대시보드", short: "활동", icon: Activity },
  { id: "stats", label: "운영 통계", short: "통계", icon: BarChart3 },
  { id: "users", label: "사용자 관리", short: "사용자", icon: Users },
  { id: "reports", label: "신고 관리", short: "신고", icon: ShieldAlert },
  { id: "notice", label: "공지 관리", short: "공지", icon: Megaphone },
  { id: "qna", label: "문의 관리", short: "문의", icon: CircleHelp },
  { id: "scratch-ai", label: "내 모델 실험실", short: "내 모델", icon: FlaskConical },
] as const;

export type AdminSection = typeof sections[number]["id"];

export default function AdminConsole({ section, onSection, onSettings, unanswered, children }: {
  section: AdminSection;
  onSection: (section: AdminSection) => void;
  onSettings: () => void;
  unanswered: number;
  children: ReactNode;
}) {
  const [model, setModel] = useState<ScratchModelStatus | null>(null);
  useEffect(() => {
    const request = new AbortController();
    async function checkAccess() {
      try {
        const response = await apiFetch("/api/admin/scratch-ai", { signal: request.signal });
        if (!response.ok) return;
        const status = await response.json();
        if (!request.signal.aborted) setModel(status);
      } catch { /* Leave the administrator-only menu hidden until the server authorizes it. */ }
    }
    void checkAccess();
    return () => request.abort();
  }, []);
  const current = sections.find(item => item.id === section)!;

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0b111c] text-slate-100 md:flex-row">
      <aside className="shrink-0 border-b border-slate-800 bg-[#101927] md:flex md:w-56 md:flex-col md:border-b-0 md:border-r"
        style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="flex items-center justify-between gap-2 px-4 py-3 md:px-5 md:py-6">
          <span className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="grid size-8 place-items-center rounded-lg bg-sky-400/15 text-sky-300"><Activity size={17} aria-hidden="true" /></span>
            와기 관리자
          </span>
          <button type="button" aria-label="앱 설정" onClick={onSettings}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 md:hidden">
            <Settings size={18} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="관리자 메뉴" className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:px-3">
          {sections.filter(item => item.id !== "scratch-ai" || model).map(({ id, label, short, icon: Icon }) => (
            <button key={id} type="button" aria-current={section === id ? "page" : undefined} onClick={() => onSection(id)}
              className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium md:w-full md:px-3 md:py-2.5 md:text-sm ${section === id ? "bg-sky-400/15 text-sky-200" : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"}`}>
              <Icon size={16} aria-hidden="true" />
              <span className="md:hidden">{short}</span><span className="hidden md:inline">{label}</span>
              {id === "qna" && unanswered > 0 && <span aria-label={`미답변 ${unanswered}건`}
                className="rounded-md bg-amber-300/15 px-1.5 py-0.5 text-[10px] text-amber-200 md:ml-auto">{unanswered}</span>}
            </button>
          ))}
        </nav>
        <button type="button" onClick={onSettings} className="m-3 mt-auto hidden items-center gap-2 rounded-lg border border-slate-800 px-3 py-2.5 text-left text-sm text-slate-300 hover:bg-slate-800 md:flex">
          <Settings size={16} aria-hidden="true" /> 앱 설정 <ChevronRight className="ml-auto" size={14} aria-hidden="true" />
        </button>
      </aside>
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <header className="sticky top-0 z-10 border-b border-slate-800 bg-[#0b111c]/95 px-4 py-3.5 backdrop-blur md:px-7">
          <h1 className="text-lg font-semibold tracking-tight">{current.label}</h1>
        </header>
        <div className="mx-auto max-w-[1500px] space-y-5 px-4 py-5 md:px-7" style={{ paddingBottom: "calc(2rem + env(safe-area-inset-bottom))" }}>
          {section === "scratch-ai" && model ? <AdminScratchAI initial={model} onModel={setModel} /> : children}
        </div>
      </main>
    </div>
  );
}
