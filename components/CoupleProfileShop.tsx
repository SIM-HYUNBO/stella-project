"use client";
/* eslint-disable @next/next/no-img-element -- Locally generated SVG profile artwork. */
import { useEffect, useRef, useState, useCallback } from "react";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { Heart, RefreshCw, Check } from "lucide-react";
import { auth, db } from "@/app/firebase";
import { apiFetch } from "@/lib/api-fetch";
import { COUPLE_DESIGNS, COUPLE_PROFILE_PRICE, CoupleProfile, coupleProfileImage } from "@/lib/couple-profiles";
import { useHiddenFriends } from "./HiddenFriends";
import PointPaymentAnimation from "./PointPaymentAnimation";
import styles from "./CoupleProfileShop.module.css";
type Pending = { toUid: string; theme: string; requestId: string };
export default function CoupleProfileShop({ balance, color, onChanged }: { balance: number; color?: string; onChanged: () => Promise<void> }) {
  const uid = auth.currentUser?.uid;
  const hidden = useHiddenFriends();
  const [friends, setFriends] = useState<{ uid: string; name: string }[]>([]);
  const [items, setItems] = useState<CoupleProfile[]>([]);
  const [theme, setTheme] = useState<string>("duck"), [toUid, setToUid] = useState("");
  const [acceptId, setAcceptId] = useState<string | null>(null);
  const [review, setReview] = useState(false), [busy, setBusy] = useState(false), [ready, setReady] = useState(false);
  const [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const pending = useRef<Pending | null>(null), lock = useRef(false);
  const storageKey = `wagie:couple-profile:${uid}`;
  const load = useCallback(async () => {
    const response = await apiFetch("/api/points/couple", { cache: "no-store" }); const data = await response.json();
    if (!response.ok) throw Error(data.error || "요청 목록을 불러오지 못했어.");
    if (auth.currentUser?.uid === uid) setItems(data.items);
  }, [uid]);
  useEffect(() => {
    let alive = true;
    try { const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null"); if (saved && typeof saved.toUid === "string" && COUPLE_DESIGNS.some(d => d.id === saved.theme) && /^[a-zA-Z0-9-]{16,64}$/.test(saved.requestId)) { pending.current = saved; setTheme(saved.theme); setToUid(saved.toUid); setReview(true); setUncertain(true); } } catch { /* Storage is optional. */ }
    void (async () => {
      try {
        if (!uid) throw Error("로그인 후 이용해 줘.");
        const snapshot = await getDocs(query(collection(db,"friends"),where("users","array-contains",uid)));
        const ids = Array.from(new Set(snapshot.docs.flatMap(d => (d.data().users as string[]).filter(id => id !== uid))));
        const profiles = await Promise.all(ids.map(id => getDoc(doc(db,"users",id))));
        if (alive) setFriends(profiles.filter(p => p.exists() && p.data()?.nickname).map(p => ({ uid: p.id, name: p.data()!.nickname })));
        await load();
      } catch(e) { if (alive) setError((e as Error).message); } finally { if (alive) setReady(true); }
    })();
    const timer = window.setInterval(() => { if (!document.hidden && !lock.current) void load().catch(() => {}); },20000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [uid, load, storageKey]);
  const visibleFriends = friends.filter(f => hidden.visible(f.uid,f.name));
  const partner = visibleFriends.find(f => f.uid === toUid);
  const perform = async (action: string, id?: string) => {
    if (lock.current || !uid || auth.currentUser?.uid !== uid) return;
    const purchase = action === "create";
    if (purchase && !pending.current && (!partner || balance < COUPLE_PROFILE_PRICE)) return;
    const request = purchase ? pending.current || { toUid, theme, requestId: crypto.randomUUID() } : null;
    if (request) { pending.current = request; setUncertain(true); try { sessionStorage.setItem(storageKey,JSON.stringify(request)); } catch { /* Retain in memory. */ } }
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      const response = await apiFetch("/api/points/couple",{ method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ action, ...(request || {id}) }) });
      const data = await response.json();
      if (!response.ok) {
        if (purchase && response.status >= 400 && response.status < 500) { pending.current = null; setUncertain(false); sessionStorage.removeItem(storageKey); }
        throw Error(data.error || "요청을 처리하지 못했어.");
      }
      if (purchase) { pending.current = null; setUncertain(false); sessionStorage.removeItem(storageKey); setReview(false); }
      setNotice(action === "create" ? "요청을 보냈어! 친구는 P 상점의 커플 프로필에서 수락할 수 있어." : action === "accept" ? "두 사람에게 커플 프로필을 적용했어!" : action === "apply" ? "내 프로필에 다시 적용했어. 무료야!" : "요청을 닫고 보낸 사람에게 30P를 환불했어.");
      await Promise.all([load(), onChanged()]);
    } catch(e) { setError((e as Error).message || "처리 결과를 확인하지 못했어. 다시 확인해 줘."); }
    finally { lock.current = false; setBusy(false); }
  };
  return <section className={styles.shop}>
    <header><span className={styles.icon}><Heart size={24}/></span><h2>둘이어서 완성되는 프로필</h2><p>같은 장면의 왼쪽과 오른쪽. 나란히 두면 하트가 이어져.</p><small>두 사람 세트 {COUPLE_PROFILE_PRICE}P · 친구는 무료 · 재적용 무료</small></header>
    <div className={styles.designs}>{COUPLE_DESIGNS.map(d => <button type="button" disabled={busy || uncertain} key={d.id} aria-pressed={theme === d.id} onClick={() => setTheme(d.id)}><Pair theme={d.id}/><span>{d.name}{theme === d.id && <Check size={13}/>}</span></button>)}</div>
    <label className={styles.label}>함께할 친구</label><div className={styles.friends}>{!ready ? <p>친구를 불러오는 중…</p> : visibleFriends.length ? visibleFriends.map(f => <button type="button" disabled={busy || uncertain} key={f.uid} aria-pressed={toUid === f.uid} onClick={() => setToUid(f.uid)}>{f.name}</button>) : <p>친구를 추가한 뒤 함께 골라 봐.</p>}</div>
    <p className={styles.fine}>요청을 보내면 30P가 차감돼. 수락 전에는 프로필이 바뀌지 않아. 수락하면 두 사람의 현재 프로필 사진이 교체돼. 거절·취소 시 전액 환불해.</p>
    {review ? <div className={styles.review}><Pair theme={theme}/><p>{partner?.name || "선택한 친구"}에게 이 디자인을 요청할까?</p><small>{uncertain ? "이전 요청을 확인해. 같은 요청은 두 번 결제되지 않아." : `${balance}P → ${balance-COUPLE_PROFILE_PRICE}P`}</small><div>{!uncertain && <button type="button" disabled={busy} onClick={() => setReview(false)}>취소</button>}<button type="button" disabled={busy} onClick={() => void perform("create")}>{uncertain ? "같은 요청 확인" : "30P로 요청 보내기"}</button></div></div> : <button className={styles.primary} type="button" disabled={busy || !partner || balance < COUPLE_PROFILE_PRICE} onClick={() => setReview(true)}>커플 프로필 요청 · 30P</button>}
    {busy && <PointPaymentAnimation color={color}/>}
    {error && <p className={styles.error} role="alert">{error}</p>}{notice && <p className={styles.notice} role="status">{notice}</p>}
    <div className={styles.heading}><h3>함께하는 프로필</h3><button type="button" disabled={busy} aria-label="요청 새로고침" onClick={() => void load().catch(e => setError(e.message))}><RefreshCw size={16}/></button></div>
    {ready && !items.length && <p className={styles.fine}>받거나 보낸 요청이 여기에 모여.</p>}
    {items.filter(item => hidden.visible(item.fromUid === uid ? item.toUid : item.fromUid,item.fromUid === uid ? item.toName : item.fromName)).map(item => <article className={styles.request} key={item.id}><Pair theme={item.theme}/><div><strong>{item.fromUid === uid ? item.toName : item.fromName}와 함께</strong><p>{COUPLE_DESIGNS.find(d => d.id === item.theme)?.name} · {{pending:"수락 대기",accepted:"함께 사용 중",declined:"거절 · 환불 완료",cancelled:"취소 · 환불 완료"}[item.status]}</p>{item.status === "pending" && <div className={styles.actions}>{item.toUid === uid ? <><button type="button" disabled={busy} onClick={() => void perform("decline",item.id)}>거절</button><button type="button" disabled={busy} onClick={() => { setReview(false); setAcceptId(item.id); }}>수락</button></> : <button type="button" disabled={busy} onClick={() => void perform("cancel",item.id)}>요청 취소 · 환불</button>}</div>}{item.status === "accepted" && <button type="button" disabled={busy} onClick={() => void perform("apply",item.id)}>내 프로필에 재적용 · 무료</button>}</div></article>)}
    {acceptId && <div className={styles.review} role="dialog" aria-label="커플 프로필 수락 확인"><p>수락하면 나와 친구의 프로필 사진이 이 디자인으로 바뀌어. 내 P는 차감되지 않아.</p><div><button type="button" disabled={busy} onClick={() => setAcceptId(null)}>취소</button><button type="button" disabled={busy} onClick={() => { const id = acceptId; setAcceptId(null); void perform("accept",id); }}>수락하고 적용</button></div></div>}
  </section>;
}
export function Pair({ theme }: { theme: string }) { return <span className={styles.pair}><img src={coupleProfileImage(theme,"left")} alt="내 프로필 · 왼쪽"/><img src={coupleProfileImage(theme,"right")} alt="친구 프로필 · 오른쪽"/></span>; }
