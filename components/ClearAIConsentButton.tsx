"use client";

import { useState } from "react";
import { clearAIConsent } from "@/lib/ai-consent-client";

export function ClearAIConsentButton({ uid }: { uid: string }) {
  const [cleared, setCleared] = useState(false);
  return <>
    <button type="button" onClick={() => { clearAIConsent(uid); setCleared(true); }}
      className="block w-full rounded-xl bg-sky-50 px-3 py-2.5 text-left text-sm font-bold text-slate-700">
      이 기기의 AI 데이터 공유 동의 철회
    </button>
    {cleared && <p role="status" className="text-xs text-slate-600">다음에 AI 기능을 사용하면 다시 동의를 요청해요.</p>}
  </>;
}
