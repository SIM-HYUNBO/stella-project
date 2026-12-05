import { Sun, Cloud, CloudRain, CloudSnow, CloudLightning, CloudFog, Umbrella, Wind, Droplets } from "lucide-react";
import { parseWeatherCard } from "@/lib/ai-weather";
export default function AIWeatherCard({value}:{value:unknown}) {
  const card=parseWeatherCard(value);if(!card)return null;
  const Icon=/뇌우/.test(card.description)?CloudLightning:/눈/.test(card.description)?CloudSnow:/비/.test(card.description)?CloudRain:/안개/.test(card.description)?CloudFog:/구름|흐림/.test(card.description)?Cloud:Sun;
  const degree=(n:number|null)=>n===null?"—":`${Math.round(n)}°`;
  return <aside aria-label={`${card.place} ${card.dayLabel} 날씨`} className="my-3 rounded-[22px] border border-sky-100 bg-white px-5 py-4 text-sky-800 shadow-[0_3px_14px_rgba(56,145,195,0.03)]">
    <p className="mb-2 text-[13px] font-medium text-sky-600">{card.place} · {card.dayLabel}<span className="ml-2 text-[10px] font-normal text-slate-400">{card.date}</span></p>
    <div className="flex items-center gap-3"><strong className="text-[32px] font-semibold leading-tight tracking-tight text-[#205573]">{card.temperature!==null?degree(card.temperature):`${degree(card.high)} / ${degree(card.low)}`}</strong><Icon size={27} strokeWidth={1.5} className="text-sky-500" aria-hidden="true"/></div>
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-sky-600"><span>{card.description}</span><span aria-hidden="true">·</span><span>최고 {degree(card.high)} / 최저 {degree(card.low)}</span>{card.rainProbability!==null&&<span className="inline-flex items-center gap-1"><span aria-hidden="true">·</span><Umbrella size={14} aria-hidden="true"/>{Math.round(card.rainProbability)}%</span>}</div>
    {(card.wind!==null||card.humidity!==null)&&<div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-400">{card.wind!==null&&<span className="inline-flex items-center gap-1"><Wind size={12} aria-hidden="true"/>바람 {card.wind}m/s</span>}{card.humidity!==null&&<span className="inline-flex items-center gap-1"><Droplets size={12} aria-hidden="true"/>습도 {card.humidity}%</span>}</div>}
    <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400"><span>예보 모델 · {card.time.replace("T"," ")} 기준</span><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="hover:text-sky-600">Open-Meteo</a></footer>
  </aside>;
}
