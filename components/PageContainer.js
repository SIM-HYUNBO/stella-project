"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Header from "/components/Header";
import AppLock from "@/components/AppLock";
import ChatKingSync from "@/components/ChatKingSync";

const NAV_ITEMS = [
  {
    label: "홈",
    path: "/home",
    icon: () => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9.5z" />
        <polyline points="9 21 9 12 15 12 15 21" />
      </svg>
    ),
  },
  {
    label: "채팅",
    path: "/avatar",
    icon: () => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    label: "단체채팅",
    path: "/groupchat",
    icon: () => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    label: "친구",
    path: "/friendmenu",
    icon: () => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
  },
  {
    label: "캘린더",
    path: "/calendar",
    icon: () => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 11h18" />
      </svg>
    ),
  },
  {
    label: "내 방",
    path: "/my-room",
    icon: () => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 21V3h16v18M2 21h20M8 21V7h8v14" />
        <circle cx="13" cy="14" r=".75" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
];

const PageContainer = ({ children }) => {
  const [locked, setLocked] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const enabled = localStorage.getItem("appLockEnabled") === "true";
    const unlocked = sessionStorage.getItem("appLockUnlocked") === "true";
    if (enabled && !unlocked) setLocked(true);
  }, []);

  if (locked) return <AppLock onUnlock={() => setLocked(false)} />;

  return (
    <div className="relative flex min-h-screen w-full justify-center bg-[var(--wagie-canvas)] [overflow-x:clip]">
      <ChatKingSync />

      <div className="flex flex-col w-full max-w-4xl relative z-10" style={{ paddingTop: "calc(60px + env(safe-area-inset-top))", paddingBottom: "calc(58px + env(safe-area-inset-bottom))" }}>
        <Header />

        <main className="w-full p-4 relative z-10">
          {children}
        </main>
      </div>

      {/* 하단 네비게이션 */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-[var(--wagie-line)] bg-[var(--wagie-surface)] min-h-[58px] flex justify-center" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="flex items-center justify-around w-full max-w-4xl px-1">
          {NAV_ITEMS.map(({ label, path, icon }) => {
            const active = pathname === path || pathname?.startsWith(path + "/");
            return (
              <button
                key={path}
                aria-label={label}
                title={label}
                aria-current={active ? "page" : undefined}
                onClick={() => router.push(path)}
                className={`flex h-[58px] flex-1 items-center justify-center border-t-2 transition-colors ${active ? "border-sky-600 text-sky-700 dark:text-sky-300" : "border-transparent text-slate-500 hover:text-sky-700 dark:text-slate-300"}`}
              >
                {icon(active)}
              </button>
            );
          })}
        </div>
      </nav>

    </div>
  );
};

export default PageContainer;
