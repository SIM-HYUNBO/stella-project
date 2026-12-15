"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Check, LockKeyhole, Monitor, Moon, Sun } from "lucide-react";
import { appPalettes, isPremiumPalette, type AppPalette } from "@/lib/app-palette";
import { useAppPalette } from "./AppPalette";

const appearances = [
  { value: "light", label: "밝게", Icon: Sun },
  { value: "dark", label: "어둡게", Icon: Moon },
  { value: "system", label: "기기 설정 따르기", Icon: Monitor },
] as const;

const paletteOrder: AppPalette[] = ["original", "lavender", "sunset", "apricot", "strawberry", "space", "rainbow"];

export default function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { palette, enabled, saving, premium, save } = useAppPalette();
  const [preview, setPreview] = useState<AppPalette | null>(null);
  const [notice, setNotice] = useState("");
  const selected = preview ?? palette;
  const locked = isPremiumPalette(selected) && !premium;

  async function applyPalette() {
    setNotice("");
    try {
      await save(selected);
      setPreview(null);
      setNotice("계정에 저장했어.");
    } catch {
      setNotice("저장하지 못했어. 다시 눌러 줘.");
    }
  }

  useEffect(() => setMounted(true), []);

  return (
    <>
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
    <fieldset className="jelly-panel rounded-[20px] bg-white px-5 py-4" disabled={saving}>
      <legend className="sr-only">와기 테마</legend>
      <div aria-hidden="true" className="text-sm font-bold text-slate-800 dark:text-slate-100">와기 테마</div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {paletteOrder.map(value => {
          const { name, colors } = appPalettes[value];
          return <label key={value} className="relative min-w-0 cursor-pointer">
            <input type="radio" name="wagie-palette" value={value} checked={selected === value}
              onChange={() => { setPreview(value); setNotice(""); }} className="peer sr-only" />
            <span className="block h-full rounded-xl border border-slate-200 p-2 text-sm text-slate-800 peer-checked:border-sky-600 peer-checked:ring-1 peer-checked:ring-sky-600 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 dark:border-slate-600 dark:text-slate-100">
              <span aria-hidden="true" data-palette-preview={value} className="wagie-palette-preview mb-2 flex h-12 items-end justify-end rounded-lg p-2">
                <span className="h-3 w-9 rounded-full" />
              </span>
              <span className="flex items-center gap-1 font-bold">{name}{palette === value && <Check size={14} aria-label="적용 중" />}</span>
              <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-300">{colors}</span>
              {isPremiumPalette(value) && <span className="mt-2 flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                {!premium && <LockKeyhole size={12} aria-hidden="true" />} 프리미엄 · 메가
              </span>}
            </span>
          </label>;
        })}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-slate-600 dark:text-slate-300" role="status">{locked ? "프리미엄·메가 회원만 적용할 수 있어." : notice || (!enabled ? "로그인하면 계정에 저장할 수 있어." : "")}</p>
        <button type="button" disabled={!enabled || locked || selected === palette} onClick={applyPalette}
          className="wagie-palette-action shrink-0 rounded-xl bg-sky-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
          {saving ? "저장 중" : "테마 적용"}
        </button>
      </div>
    </fieldset>
    </>
  );
}
