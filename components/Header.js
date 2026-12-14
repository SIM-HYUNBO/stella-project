import Link from "next/link";
import RobotWelcomeArt from "./RobotWelcomeArt";
import localFont from "next/font/local";

const jua = localFont({ src: "../app/fonts/google/Jua-Regular.ttf", weight: "400", display: "swap", preload: false });

const Header = () => {
  return (
    <header className="wagie-palette-bar fixed top-0 left-0 right-0 z-50 w-full bg-white border-b border-gray-100" style={{ boxShadow: "0 1px 12px rgba(0,0,0,0.06)", paddingTop: "env(safe-area-inset-top)" }}>
      <div className="absolute inset-0 bg-[linear-gradient(105deg,transparent_40%,rgba(255,255,255,0.15)_50%,transparent_60%)] animate-[shimmer_4s_infinite]" />

      <div className="relative flex justify-between items-center px-5 py-3">
        <Link href="/home" className="flex items-center gap-2">
          <img src="/wag.png" alt="와기 로고" className="h-9 w-9 shrink-0 object-contain" />
          <span className={`${jua.className} wagie-palette-brand text-[28px] text-sky-400 drop-tracking-wide`}>
            WAGIE
          </span>
          <span className="hidden min-[420px]:inline text-[14px] text-gray-400 font-light ml-2 animate-[fadeInSlow_1.2s_ease_0.8s_both]">
            wagging duck
          </span>
        </Link>

        <div className="wagie-palette-header-actions flex shrink-0 items-center gap-2">
          <Link href="/help" className="mr-6 flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-[#50caff] transition-transform active:scale-90" title="도움말" aria-label="도움말 열기">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.7 9a2.4 2.4 0 1 1 3.5 2.13c-.76.4-1.2.95-1.2 1.87" />
              <circle cx="12" cy="16.4" r="0.85" fill="currentColor" stroke="none" />
            </svg>
          </Link>
          <Link href="/robot" className="relative w-9 h-9 rounded-full bg-sky-100 flex items-center justify-center active:scale-90 transition-transform" title="AI" aria-label="AI 채팅 열기">
            <span className="absolute -top-1 -right-1 bg-red-400 text-white text-[8px] font-bold px-1 py-0.5 rounded-full leading-none">NEW</span>
            <RobotWelcomeArt color="var(--palette-on-accent, #38bdf8)" icon />
          </Link>
          <Link href="/tools" aria-label="설정" title="설정"
            className="grid h-[38px] w-[38px] place-items-center rounded-full border border-white bg-sky-100 text-[#50caff] shadow-sm transition-transform active:scale-90 dark:border-slate-600 dark:bg-[#19263a] dark:shadow-none">
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="
      M9.8 3.6 Q10 2 12 2 Q14 2 14.2 3.6
      L14.6 5.1 Q15 6.5 16.4 6.4
      L18 6 Q19.5 5.5 20.5 7.2
      Q21.5 8.9 20.3 10
      L19.1 11 Q18 12 19.1 13
      L20.3 14 Q21.5 15.1 20.5 16.8
      Q19.5 18.5 18 18
      L16.4 17.6 Q15 17.5 14.6 18.9
      L14.2 20.4 Q14 22 12 22
      Q10 22 9.8 20.4
      L9.4 18.9 Q9 17.5 7.6 17.6
      L6 18 Q4.5 18.5 3.5 16.8
      Q2.5 15.1 3.7 14
      L4.9 13 Q6 12 4.9 11
      L3.7 10 Q2.5 8.9 3.5 7.2
      Q4.5 5.5 6 6
      L7.6 6.4 Q9 6.5 9.4 5.1 Z
    " />
    <circle cx="12" cy="12" r="3.1" />
  </svg>
</Link>
        </div>
      </div>

      <style jsx>{`
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(200%); }
        }
        @keyframes fadeInSlow {
          0% { opacity: 0; transform: translateY(3px); }
          100% { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </header>
  );
};

export default Header;
