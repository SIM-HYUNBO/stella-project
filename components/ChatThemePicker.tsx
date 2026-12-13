"use client";

import { useState } from "react";
import { Palette } from "lucide-react";
import { WALLPAPERS } from "@/lib/chat-wallpapers";

export default function ChatThemePicker({
  value,
  onChange,
  colors,
}: {
  value: string;
  onChange: (id: string) => void;
  colors: { id: string; from: string; to: string }[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label="테마 선택" title="테마 선택" aria-expanded={open}
        onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }}>
        <Palette size={20} aria-hidden="true" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[9998]" onClick={() => setOpen(false)} />
          <div className="fixed top-[56px] right-3 z-[9999] w-60 rounded-2xl border border-gray-100 bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}>
            <p className="mb-2 text-[11px] font-black uppercase tracking-wider text-gray-400">색상 테마</p>
            <div className="mb-4 flex gap-2.5">
              {colors.map(c => (
                <button key={c.id} type="button" title={c.id}
                  onClick={() => { onChange(c.id); setOpen(false); }}
                  className={`h-8 w-8 rounded-full transition-transform ${value === c.id ? "scale-110" : "hover:scale-105"}`}
                  style={{
                    background: `linear-gradient(135deg, ${c.from}, ${c.to})`,
                    boxShadow: value === c.id ? `0 0 0 2px white, 0 0 0 4px ${c.from}` : "0 2px 6px rgba(0,0,0,0.15)",
                  }} />
              ))}
            </div>
            <p className="mb-2 text-[11px] font-black uppercase tracking-wider text-gray-400">배경 테마</p>
            <div className="grid grid-cols-4 gap-2">
              {WALLPAPERS.map(w => (
                <button key={w.id} type="button" title={w.label}
                  onClick={() => { onChange(w.id); setOpen(false); }}
                  className={`relative h-14 w-full min-w-0 overflow-hidden rounded-xl transition-transform ${value === w.id ? "scale-110 ring-2 ring-sky-400 ring-offset-2" : "hover:scale-105"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- 작은 썸네일이라 next/image 최적화가 불필요함 */}
                  <img src={w.image} alt={w.label} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
