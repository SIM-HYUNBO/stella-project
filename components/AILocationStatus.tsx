"use client";
import { useEffect, useSyncExternalStore } from "react";
import { MapPin, MapPinOff, LoaderCircle } from "lucide-react";
import { aiLiveLocation } from "@/lib/ai-live-location";
export default function AILocationStatus() {
  const location=useSyncExternalStore(aiLiveLocation.subscribe,aiLiveLocation.snapshot,aiLiveLocation.serverSnapshot);
  useEffect(()=>aiLiveLocation.mount(),[]);
  const on=location.status==="ok"||location.status==="loading";
  const label=location.status==="ok"?"위치 갱신 중":location.status==="loading"?"위치 확인 중…":location.status==="denied"?"위치 권한 확인":location.status==="paused"?"위치 일시 중지":"현재 위치 사용";
  return <div className="mb-2 flex items-center justify-end gap-2 px-2 text-[10px] text-slate-400"><button type="button" aria-pressed={on} title={on?"AI 사용 중 위치 갱신 끄기":"위치를 허용하면 AI 페이지를 사용하는 동안 현재 위치를 갱신해. 기록은 저장하지 않아."} onClick={()=>on?aiLiveLocation.disable():aiLiveLocation.enable()} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 transition hover:bg-sky-50 focus-visible:outline-sky-300"><span aria-hidden="true">{location.status==="loading"?<LoaderCircle size={12} className="animate-spin motion-reduce:animate-none"/>:on?<MapPin size={12}/>:<MapPinOff size={12}/>}</span><span>{label}</span></button>{location.status==="ok"&&<span>AI를 쓰는 동안만</span>}</div>;
}
