"use client";
import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { auth, db } from "@/app/firebase";
import { apiFetch } from "@/lib/api-fetch";
import { HOME_HEADER_COLORS, POINT_ITEMS, CosmeticSelection, validCosmetics } from "@/lib/point-shop";

const Context = createContext<{ values: Record<string, CosmeticSelection>; register: (name: string) => void }>({ values: {}, register: () => {} });
export function PointCosmeticsProvider({ children }: { children: ReactNode }) {
  const [names, setNames] = useState<string[]>([]);
  const [values, setValues] = useState<Record<string, CosmeticSelection>>({});
  const [ready, setReady] = useState(false);
  const register = useCallback((name: string) => { if (name) setNames(old => old.includes(name) ? old : [...old, name]); }, []);
  useEffect(() => onAuthStateChanged(auth, user => { setReady(!!user); if (user) void apiFetch("/api/points?walletOnly=1").catch(() => {}); else setValues({}); }), []);
  useEffect(() => {
    if (!ready || !names.length) return;
    const stops: (() => void)[] = [];
    for (let i = 0; i < names.length; i += 30) {
      stops.push(onSnapshot(query(collection(db, "users"), where("nickname", "in", names.slice(i, i + 30))), snapshot => {
        setValues(previous => { const next = { ...previous }; snapshot.docs.forEach(doc => { const data = doc.data(); next[data.nickname] = validCosmetics(data.cosmetics); }); return next; });
      }, () => {}));
    }
    return () => stops.forEach(stop => stop());
  }, [names, ready]);
  return <Context.Provider value={{ values, register }}>{children}</Context.Provider>;
}
export function usePointCosmetics(nickname: string) {
  const { values, register } = useContext(Context);
  useEffect(() => { register(nickname); }, [nickname, register]);
  return values[nickname] || {};
}
export function CosmeticName({ nickname }: { nickname: string }) {
  const c = usePointCosmetics(nickname);
  return <span className="points-name" data-effect={c.nickname}>{nickname}</span>;
}
export function HomeHeaderEdge({ value }: { value?: string }) {
  const color = value ? HOME_HEADER_COLORS[value] : undefined;
  return color?.edge ? <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] border-2"
    style={{ borderColor: color.edge, boxShadow: `inset 0 0 0 1px ${color.shine}` }} /> : null;
}
export function DuckBadge({ outfit }: { outfit?: string }) {
  if (!outfit) return null;
  return <svg className="points-duck" aria-label={POINT_ITEMS.find(item => item.id === outfit)?.name || "오리"} width="21" height="23" viewBox="0 0 44 48"><ellipse cx="22" cy="34" rx="16" ry="12" fill="#ffd84d" stroke="#fff" strokeWidth="2"/><circle cx="22" cy="21" r="14" fill="#ffe366" stroke="#fff" strokeWidth="2"/><circle cx="17" cy="20" r="2" fill="#364152"/><circle cx="27" cy="20" r="2" fill="#364152"/><ellipse cx="22" cy="26" rx="6" ry="3.5" fill="#ff922b"/>{outfit === "duck-cap" ? <><path d="M9 14a13 13 0 0 1 26 0" fill="#6a8bd5"/><path d="M8 14h32v4H8Z" fill="#526fbd"/></> : outfit === "duck-scarf" ? <><path d="M10 31q12 5 24 0v5q-12 6-24 0" fill="#ed8b9f"/><path d="m27 35 7 1-2 10-7-2" fill="#ed8b9f"/></> : outfit === "duck-beret" ? <><ellipse cx="22" cy="10" rx="16" ry="7" fill="#a78bcb"/><path d="M22 4v-3" stroke="#705092" strokeWidth="3"/></> : outfit === "duck-party" ? <><path d="M10 13 22 0l12 13Z" fill="#f39fb6"/><path d="m15 8 13 0" stroke="#ffe484" strokeWidth="3"/></> : outfit === "duck-flower" ? <><circle cx="32" cy="10" r="7" fill="#ec9cbb"/><circle cx="32" cy="10" r="3" fill="#fff3a7"/></> : outfit === "duck-headphones" ? <><path d="M8 22V14a14 14 0 0 1 28 0v8" fill="none" stroke="#729ecf" strokeWidth="4"/><rect x="5" y="16" width="7" height="13" rx="3" fill="#91cdec"/><rect x="32" y="16" width="7" height="13" rx="3" fill="#91cdec"/></> : outfit === "duck-wizard" ? <><path d="m8 14 11-14 9 5 7 9Z" fill="#8569bc"/><path d="m19 7 2-3 2 3-2 3Z" fill="#ffe293"/></> : outfit === "duck-bow" ? <><path d="m22 10-11-7v14l11-7 11-7v14Z" fill="#eb8ba9"/><circle cx="22" cy="10" r="3" fill="#c86f91"/></> : outfit === "duck-santa" ? <><path d="M8 13Q17-8 35 6L29 15Z" fill="#dd6774"/><path d="M8 14h25" stroke="white" strokeWidth="5"/><circle cx="35" cy="6" r="4" fill="white"/></> : <path d="m11 12-2-9 9 4 4-7 4 7 9-4-2 9Z" fill="#f7c951" stroke="#fff3b0" strokeWidth="1.5"/>}</svg>;
}
export function ProfileBackdrop({ value }: { value?: string }) { return value ? <div aria-hidden="true" className="points-backdrop" data-background={value}><i /><i /><i /><i /><i /><i /></div> : null; }
export function PublicProfileBackdrop({ nickname }: { nickname: string }) {
  const c = usePointCosmetics(nickname);
  return <ProfileBackdrop value={c.background} />;
}
