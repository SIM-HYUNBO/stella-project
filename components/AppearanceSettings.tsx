"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";

const appearances = [
  { value: "light", label: "밝게", Icon: Sun },
  { value: "dark", label: "어둡게", Icon: Moon },
  { value: "system", label: "기기 설정 따르기", Icon: Monitor },
] as const;

export default function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <fieldset className="jelly-panel rounded-[20px] bg-white px-5 py-4">
      <legend className="sr-only">화면 모드</legend>
      <div aria-hidden="true" className="text-sm font-bold text-slate-800">화면 모드</div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {appearances.map(({ value, label, Icon }) => (
          <label key={value} className="relative min-w-0 cursor-pointer">
            <input type="radio" name="wagie-appearance" value={value} disabled={!mounted}
              checked={mounted && theme === value} onChange={() => setTheme(value)} className="peer sr-only" />
            <span className="flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-1 py-2 text-center text-xs font-semibold text-slate-700 transition-colors peer-checked:border-sky-500 peer-checked:bg-sky-100 peer-checked:text-sky-800 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sky-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:peer-checked:border-sky-400 dark:peer-checked:bg-sky-950 dark:peer-checked:text-sky-200">
              <Icon size={17} aria-hidden="true" />
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
