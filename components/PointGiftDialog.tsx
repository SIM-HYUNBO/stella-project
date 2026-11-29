"use client";
import { useEffect, useRef, useState } from "react";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { Gift, ArrowRight, X } from "lucide-react";
import { auth, db } from "@/app/firebase";
import { apiFetch } from "@/lib/api-fetch";
import { PointWallet } from "@/lib/point-shop";
import { useHiddenFriends } from "./HiddenFriends";
import PointPaymentAnimation from "./PointPaymentAnimation";
import styles from "./PointGiftDialog.module.css";

type Friend = { uid: string; name: string };
type Pending = { requestId: string; toUid: string; amount: number };
export default function PointGiftDialog({ balance, color, onClose, onSent }: { balance: number; color?: string; onClose: () => void; onSent: (wallet: PointWallet, name: string, amount: number) => void }) {
  const hidden = useHiddenFriends();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);
  const [toUid, setToUid] = useState("");
  const [amount, setAmount] = useState("");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<Pending | null>(null), lock = useRef(false);
  const owner = useRef(auth.currentUser?.uid);
  const storageKey = `wagie:pending-point-gift:${owner.current}`;
  useEffect(() => {
    let alive = true;
    try {
      const value = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      if (value && /^[a-zA-Z0-9-]{16,64}$/.test(value.requestId) && typeof value.toUid === "string" && Number.isSafeInteger(value.amount) && value.amount > 0) {
        pending.current = value; setToUid(value.toUid); setAmount(String(value.amount)); setReview(true); setUncertain(true);
      }
    } catch { /* Browser storage is optional. */ }
    void (async () => {
      try {
        if (!owner.current) throw Error("다시 로그인해 줘.");
        const snapshot = await getDocs(query(collection(db, "friends"), where("users", "array-contains", owner.current)));
        const ids = Array.from(new Set(snapshot.docs.flatMap(d => (d.data().users as string[]).filter(id => id !== owner.current))));
        const profiles = await Promise.all(ids.map(id => getDoc(doc(db, "users", id))));
        if (alive) setFriends(profiles.filter(p => p.exists() && p.data()?.nickname).map(p => ({ uid: p.id, name: p.data()!.nickname })).sort((a,b) => a.name.localeCompare(b.name, "ko")));
      } catch(e) { if (alive) setError((e as Error).message || "친구를 불러오지 못했어."); }
      finally { if (alive) setLoading(false); }
    })();
    const old = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { alive = false; document.body.style.overflow = old; };
  }, [storageKey]);
  const visible = friends.filter(f => hidden.visible(f.uid, f.name));
  const friend = visible.find(f => f.uid === toUid);
  const valid = !!friend && Number.isSafeInteger(Number(amount)) && Number(amount) > 0 && Number(amount) <= balance;
  const send = async () => {
    if (lock.current || (!valid && !pending.current) || auth.currentUser?.uid !== owner.current) return;
    const gift = pending.current || { requestId: crypto.randomUUID(), toUid, amount: Number(amount) };
    pending.current = gift; lock.current = true; setBusy(true); setError("");
    try { sessionStorage.setItem(storageKey, JSON.stringify(gift)); } catch { /* In-memory retry ID still protects retries. */ }
    const startedAt = performance.now();
    try {
      const response = await apiFetch("/api/points", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "gift", ...gift }) });
      const data = await response.json();
      if (!response.ok) {
        if (response.status < 500) { pending.current = null; setUncertain(false); try { sessionStorage.removeItem(storageKey); } catch {} }
        throw Error(data.error || "선물을 처리하지 못했어.");
      }
      pending.current = null; try { sessionStorage.removeItem(storageKey); } catch {}
      await new Promise(resolve => window.setTimeout(resolve, Math.max(0, 1600 - (performance.now() - startedAt))));
      if (auth.currentUser?.uid === owner.current) onSent(data, friend?.name || "친구", gift.amount);
      onClose();
    } catch(e) { setUncertain(!!pending.current); setError(pending.current ? "전송 상태를 확인하지 못했어. 같은 선물 확인을 눌러 줘. 다시 차감되지 않아." : (e as Error).message); }
    finally { lock.current = false; setBusy(false); }
  };
  return <div className={styles.overlay}><section role="dialog" aria-modal="true" aria-label="P 선물하기" className={styles.dialog} onKeyDown={e => { if (e.key === "Escape" && !busy) onClose(); }}>
    <header><span><Gift size={20} />P 선물하기</span><button type="button" autoFocus disabled={busy} onClick={onClose} aria-label="선물 창 닫기"><X size={20} /></button></header>
    {busy ? <PointPaymentAnimation gifting color={color} /> : review ? <div className={styles.review}><Gift size={30} /><h2>{friend?.name || "친구"}에게 <b>{amount}P</b></h2><p>{uncertain ? "이전 선물의 처리 결과를 확인해." : "확인하면 내 잔액에서 빠지고 친구에게 바로 들어가."}</p>{!uncertain && <small>{balance}P <ArrowRight size={11} />{balance - Number(amount)}P</small>}</div> : <>
      <label className={styles.label}>받을 친구</label><div className={styles.friends}>{loading ? <p>친구를 불러오고 있어…</p> : visible.length ? visible.map(f => <button type="button" key={f.uid} aria-pressed={toUid === f.uid} onClick={() => setToUid(f.uid)}>{f.name}</button>) : <p>선물할 친구가 아직 없어.</p>}</div>
      <label htmlFor="gift-points" className={styles.label}>선물할 포인트 <small>내 잔액 {balance}P</small></label><div className={styles.input}><input id="gift-points" type="number" inputMode="numeric" min="1" max={balance} step="1" value={amount} onChange={e => setAmount(e.target.value)} placeholder="얼마나 보낼까?" /><span>P</span></div>
      <div className={styles.quick}>{[10,50,100].map(n => <button type="button" disabled={n > balance} key={n} onClick={() => setAmount(String(n))}>{n}P</button>)}</div><p className={styles.free}>선물 수수료는 없어. 보낸 만큼 친구에게 전달돼.</p>
    </>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {!busy && <footer>{review && !uncertain && <button type="button" onClick={() => setReview(false)}>이전</button>}<button type="button" disabled={uncertain ? false : !valid} onClick={() => review ? void send() : setReview(true)}>{uncertain ? "같은 선물 확인" : review ? "P 선물 보내기" : "선물 확인"}</button></footer>}
  </section></div>;
}
