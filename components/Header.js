import Link from "next/link";
import RobotWelcomeArt from "./RobotWelcomeArt";
import localFont from "next/font/local";

const jua = localFont({ src: "../app/fonts/google/Jua-Regular.ttf", weight: "400", display: "swap", preload: false });

const Header = () => {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 w-full bg-white border-b border-gray-100" style={{ boxShadow: "0 1px 12px rgba(0,0,0,0.06)", paddingTop: "env(safe-area-inset-top)" }}>
      <div className="absolute inset-0 bg-[linear-gradient(105deg,transparent_40%,rgba(255,255,255,0.15)_50%,transparent_60%)] animate-[shimmer_4s_infinite]" />

      <div className="relative flex justify-between items-center px-5 py-3">
        <Link href="/home" className="flex items-center gap-2">
          <img src="/wag.png" alt="와기 로고" className="h-9 w-9 shrink-0 object-contain" />
          <span className={`${jua.className} text-[28px] text-sky-400 drop-tracking-wide`}>
            WAGIE
          </span>
          <span className="hidden min-[420px]:inline text-[14px] text-gray-400 font-light ml-2 animate-[fadeInSlow_1.2s_ease_0.8s_both]">
            wagging duck
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <Link href="/help" className="mr-6 flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-[#50caff] transition-transform active:scale-90" title="도움말" aria-label="도움말 열기">
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M9.7 9a2.4 2.4 0 1 1 3.5 2.13c-.76.4-1.2.95-1.2 1.87" />
              <circle cx="12" cy="16.4" r="0.85" fill="currentColor" stroke="none" />
            </svg>
          </Link>
          <Link href="/robot" className="relative w-9 h-9 rounded-full bg-sky-100 flex items-center justify-center active:scale-90 transition-transform" title="AI" aria-label="AI 채팅 열기">
            <span className="absolute -top-1 -right-1 bg-red-400 text-white text-[8px] font-bold px-1 py-0.5 rounded-full leading-none">NEW</span>
            <RobotWelcomeArt color="#38bdf8" icon />
          </Link>
          <Link
  href="/tools"
  className="w-9 h-9 rounded-full bg-sky-100 flex items-center justify-center active:scale-90 transition-transform"
>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="#50caff"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="
      M10 3.5 Q10 2 12 2 Q14 2 14 3.5
      L14.5 5.5 Q15.8 6 16.65 6.65
      L18.6 5.85 Q20.1 5.2 21.1 6.925
      Q22.15 8.65 20.675 9.7
      L18.925 10.975 Q19.175 12 18.925 13.025
      L20.675 14.3 Q22.15 15.35 21.1 17.075
      Q20.1 18.8 18.6 18.15
      L16.65 17.35 Q15.8 18 14.5 18.5
      L14 20.5 Q14 22 12 22
      Q10 22 10 20.5
      L9.5 18.5 Q8.2 18 7.35 17.35
      L5.4 18.15 Q3.9 18.8 2.9 17.075
      Q1.85 15.35 3.325 14.3
      L5.075 13.025 Q4.825 12 5.075 10.975
      L3.325 9.7 Q1.85 8.65 2.9 6.925
      Q3.9 5.2 5.4 5.85
      L7.35 6.65 Q8.2 6 9.5 5.5 Z
    " />
    <circle cx="12" cy="12" r="3.2" />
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
