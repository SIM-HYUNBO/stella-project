"use client";

import { ChevronLeft as BackIcon } from "lucide-react";
import { navigateBack } from "@/lib/back-navigation";
import { useRouter } from "next/navigation";

export default function PlaymobilPage() {
  const router = useRouter();

  return (
    <div style={{ width: "100%", height: "100vh", position: "relative" }}>
      <button
        onClick={() => navigateBack(router)}
        className="jelly-control fixed top-4 right-4 z-[100] w-11 h-11 rounded-[14px] bg-sky-200 flex items-center justify-center text-white font-bold text-lg active:scale-95 transition-transform"
      >
        <BackIcon aria-hidden="true" size={20} strokeWidth={1.8} className="inline-block shrink-0 align-middle" />
      </button>
      <iframe
        src="/playmobil_v5.html"
        title="Playmobil Character"
        style={{ width: "100%", height: "100%", border: "none" }}
      />
    </div>
  );
}
