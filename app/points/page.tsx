"use client";
/* eslint-disable @next/next/no-img-element -- Profile data URLs and local mascot artwork. */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { ArrowLeft, Check, Coins, Gift, Palette, History, Sparkles, X } from "lucide-react";
import { auth, db } from "@/app/firebase";
import { apiFetch } from "@/lib/api-fetch";
import { AI_PROFILE_PRICE, POINT_ITEMS, CosmeticKind, CosmeticSelection, PointWallet } from "@/lib/point-shop";
import { DuckBadge, ProfileBackdrop } from "@/components/PointCosmetics";
import { WALLET_COLORS } from "@/lib/wallet-colors";
import PointGiftDialog from "@/components/PointGiftDialog";
import PointPaymentAnimation from "@/components/PointPaymentAnimation";
import PointWalletCard from "@/components/PointWalletCard";
import { EXTRA_BUBBLE_TEXTURES } from "@/lib/bubble-textures";
import styles from "./shop.module.css";

const TABS = [{ id: "ai", name: "AI 프로필" }, { id: "frame", name: "액자" }, { id: "bubble", name: "말풍선" }, { id: "nickname", name: "닉네임" }, { id: "duck", name: "오리 의상" }, { id: "background", name: "배경" }];
type Item = typeof POINT_ITEMS[number];
export default function PointsPage() {
  const [wallet, setWallet] = useState<PointWallet | null>(null);
  const [nickname, setNickname] = useState("나");
  const [photo, setPhoto] = useState("/wag.png");
  const [tab, setTab] = useState("ai");
  const [preview, setPreview] = useState<CosmeticSelection>({});
  const [confirm, setConfirm] = useState<Item | "ai" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showGift, setShowGift] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [walletColorDraft, setWalletColorDraft] = useState("navy");
  const [adminAdjustment, setAdminAdjustment] = useState<{ authorized: boolean; applied?: boolean } | null>(null);
  const [history, setHistory] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [art, setArt] = useState<{ image: string; requestId: string } | null>(null);
  const [gallery, setGallery] = useState<{ image: string; requestId: string }[]>([]);
  const lock = useRef(false);
  const requestId = useRef<string | null>(null);
  const load = async () => {
    const owner = auth.currentUser?.uid;
    const response = await apiFetch("/api/points"), data = await response.json();
    if (!response.ok) throw Error(data.error || "P 지갑을 불러오지 못했어.");
    if (auth.currentUser?.uid !== owner) return;
    setWallet(data); setWalletColorDraft(data.walletColor || "navy"); setPreview(data.equipped); setGallery(data.generated || []);
  };
  useEffect(() => onAuthStateChanged(auth, async user => {
    if (!user) { setAdminAdjustment(null); setShowGift(false); setWallet(null); setError("로그인 후 P 지갑을 열어 줘."); return; }
    try {
      setError("");
      const adminStatus = await apiFetch("/api/points/admin-adjustment").then(r => r.ok ? r.json() : null).catch(() => null);
      if (auth.currentUser?.uid !== user.uid) return;
      setAdminAdjustment(adminStatus);
      const profile = await getDoc(doc(db, "users", user.uid));
      if (auth.currentUser?.uid !== user.uid) return;
      setNickname(profile.data()?.nickname || "나"); setPhoto(profile.data()?.profileImage || "/wag.png");
      await load();
    } catch(e) { setError((e as Error).message); }
  }), []);
  const act = async (body: Record<string, unknown>) => {
    if (lock.current) return;
    const startedAt = performance.now();
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      const response = await apiFetch("/api/points", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) { if (body.action === "generate" && response.status !== 409) requestId.current = null; throw Error(data.error); }
      if (body.action === "generate") { setArt(data); requestId.current = null; await load(); setNotice("AI가 분위기에 맞춰 일러스트를 만들었어. 마음에 들면 적용해 봐!"); }
      else { setWallet(data); setWalletColorDraft(data.walletColor || "navy"); setPreview(data.equipped); if (body.action === "apply-ai" && art) { setPhoto(art.image); setNotice("프로필 사진을 바꿨어!"); } else setNotice(body.action === "buy" ? "구매하고 적용했어! 다시 적용할 때는 무료야." : body.action === "wallet-color" ? "지갑 색상을 저장했어!" : "꾸미기를 바꿨어!"); }
    } catch(e) { setError((e as Error).message || "처리하지 못했어."); if (body.action === "generate") await load().catch(() => {}); }
    finally {
      if (body.action === "buy" || body.action === "generate") await new Promise(resolve => window.setTimeout(resolve, Math.max(0, 1600 - (performance.now() - startedAt))));
      lock.current = false; setBusy(false); setConfirm(null);
    }
  };
  const adjustAdminBalance = async () => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      const response = await apiFetch("/api/points/admin-adjustment", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "잔액을 조정하지 못했어.");
      setAdminAdjustment({ authorized: true, applied: true });
      setNotice(result.alreadyApplied ? "이미 적용한 조정이야. 추가 지급은 하지 않았어." : "P 잔액을 1,000P로 맞췄어!");
      await load();
    } catch (error) { setError((error as Error).message); }
    finally { lock.current = false; setBusy(false); }
  };
  const equipped = (kind: CosmeticKind, id: string) => setPreview(previous => ({ ...previous, [kind]: id }));
  return <main className={styles.page}>
    <header className={styles.header}><Link href="/home" aria-label="홈으로 돌아가기"><ArrowLeft size={21} /></Link><span>WAGIE <b>P</b></span><button type="button" aria-label="P 사용 내역" onClick={() => setHistory(v => !v)}><History size={20} /></button></header>
    <div className={styles.content}>
      <section className={styles.wallet}><div><span className={styles.eyebrow}>A LITTLE MORE YOU</span><h1>나답게 반짝이는<br/>작은 변화.</h1><p>처음 만난 선물 <b>100P</b>로 시작해 봐.</p></div><PointWalletCard balance={wallet?.balance ?? null} nickname={nickname} color={walletColorDraft} /></section>
      <div className={styles.walletActions}><button type="button" disabled={busy || !wallet} onClick={() => setShowGift(true)}><Gift size={16} />P 선물하기</button><button type="button" aria-expanded={showPalette} onClick={() => { setShowPalette(v => !v); setWalletColorDraft(wallet?.walletColor || "navy"); }}><Palette size={16} />지갑 색상</button></div>
      {showPalette && <section className={styles.palette}><div><h2>나만의 지갑 색</h2><small>색상 변경은 무료야.</small></div><div role="radiogroup" aria-label="지갑 색상 팔레트" className={styles.swatches}>{WALLET_COLORS.map(c => <button type="button" role="radio" aria-checked={walletColorDraft === c.id} aria-label={c.name} title={c.name} key={c.id} onClick={() => setWalletColorDraft(c.id)} style={{ background: `linear-gradient(135deg,${c.top},${c.bottom})`, color: c.ink }}>{walletColorDraft === c.id && <Check size={17} />}</button>)}</div><footer><span>{WALLET_COLORS.find(c => c.id === walletColorDraft)?.name}</span><button type="button" disabled={busy || !wallet || (wallet.walletColor || "navy") === walletColorDraft} onClick={() => void act({ action: "wallet-color", color: walletColorDraft })}>{busy ? "저장 중…" : "색상 저장 · 무료"}</button></footer></section>}
      <div className={styles.allowance}><span>라이트 <b>매월 10P</b></span><span>프리미엄 <b>매월 200P</b></span><Link href="/upgrade">멤버십 보기 →</Link></div>
      <p className={styles.fine}>활성 멤버십은 한국 시간 매월 첫 접속 시 지급돼. 무료 체험은 제외되며, 같은 달 라이트에서 프리미엄으로 바꾸면 차액 190P를 더 받아.</p>
      {nickname === "Stella" && adminAdjustment && <section className={styles.palette} aria-label="관리자 일회성 잔액 조정"><h2>관리자 잔액 조정</h2>{adminAdjustment.authorized ? <><p className={styles.fine}>현재 잔액을 1,000P로 맞춰. 한 번만 적용되며 기존 구매 내역은 유지돼.</p><button type="button" disabled={busy || adminAdjustment.applied} onClick={() => void adjustAdminBalance()}>{adminAdjustment.applied ? "1회 조정 완료" : busy ? "처리 중…" : "잔액을 1,000P로 맞추기"}</button></> : <><p className={styles.fine}>Vercel 환경변수 ADMIN_UIDS에 내 UID를 등록하고 재배포하면 사용할 수 있어. 기존 값이 있으면 쉼표로 구분해서 추가해 줘.</p><button type="button" onClick={() => { const uid = auth.currentUser?.uid; if (uid) void navigator.clipboard.writeText(uid).then(() => setNotice("관리자 등록용 UID를 복사했어."), () => setError("UID 복사에 실패했어. Firebase Authentication에서 내 UID를 확인해 줘.")); }}>내 UID 복사</button></>}</section>}
      {error && <p className={styles.error} role="alert">{error}{!wallet && <button type="button" onClick={() => void load().catch(e => setError(e.message))}>다시 불러오기</button>}</p>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      {history && <section className={styles.history}><h2>P 사용 내역</h2>{wallet?.history.map((entry, i) => <div key={i}><span>{entry.label}<small>{new Date(entry.at).toLocaleDateString("ko-KR")}</small></span><b className={entry.amount > 0 ? styles.credit : ""}>{entry.amount > 0 ? "+" : ""}{entry.amount}P</b></div>)}</section>}
      <section className={styles.preview} aria-label="꾸미기 미리보기"><ProfileBackdrop value={preview.background} /><span className={styles.eyebrow}>PREVIEW</span><div className="points-avatar" data-frame={preview.frame} style={{ width: 92, height: 92 }}><img src={photo} alt="프로필 미리보기" className={styles.avatar} /><DuckBadge outfit={preview.duck} /></div><strong className="points-name" data-effect={preview.nickname}>{nickname}</strong><span className={styles.bubble} data-texture={preview.bubble} style={EXTRA_BUBBLE_TEXTURES[preview.bubble || ""]}>오늘도, 나답게 🦆</span><small>선택한 상품은 여기서 먼저 볼 수 있어.</small></section>
      <nav className={styles.tabs} aria-label="상점 분류">{TABS.map(t => <button type="button" key={t.id} onClick={() => { setTab(t.id); if (wallet) setPreview(wallet.equipped); }} aria-pressed={tab === t.id}>{t.name}</button>)}</nav>
      {tab === "ai" ? <section className={styles.ai}><span className={styles.aiIcon}><Sparkles size={25} /></span><h2>내 분위기를 그리는 AI</h2><p>원하는 주인공·색감·분위기를 적어 봐.<br/>이미지 생성 AI가 프로필 사진을 직접 그려 줘.</p><label htmlFor="profile-prompt" className="sr-only">프로필 분위기</label><textarea id="profile-prompt" maxLength={300} value={prompt} disabled={busy} onChange={e => setPrompt(e.target.value)} placeholder="예: 왕관을 쓴 연보라 고양이, 포근한 노란 배경" /><div className={styles.aiFoot}><span>생성 1회 <b>{AI_PROFILE_PRICE}P</b> · 실패하면 자동 환불</span><button type="button" disabled={busy || !wallet || wallet.balance < AI_PROFILE_PRICE || !prompt.trim()} onClick={() => setConfirm("ai")}>{busy ? "처리 중…" : "프로필 만들기"}<Sparkles size={15} /></button></div><p className={styles.fine}>실제 이미지 생성에는 1~2분 정도 걸릴 수 있어. 완성 후 프로필에 적용할 수 있어.</p>
        {art && <div className={styles.art}><img src={art.image} alt="AI가 만든 프로필" /><button type="button" disabled={busy} onClick={() => void act({ action: "apply-ai", requestId: art.requestId })}>프로필로 적용 · 무료</button><a href={art.image} download={art.image.startsWith("data:image/svg") ? "wagie-profile.svg" : "wagie-profile.jpg"}>이미지 저장</a></div>}
        {gallery.length > 0 && <div className={styles.gallery}><h3>내가 만든 프로필</h3>{gallery.map(g => <button type="button" key={g.requestId} onClick={() => setArt(g)}><img src={g.image} alt="이전 AI 프로필 선택" /></button>)}</div>}
      </section> : <><div className={styles.sectionHeading}><span>한 번 구매하면 계속 사용 가능</span><button type="button" disabled={busy || !wallet} onClick={() => void act({ action: "equip", itemId: "none", kind: tab })}>{tab === "background" ? "무배경으로 · 무료" : "기본으로 되돌리기 · 무료"}</button></div><section className={styles.items}>{POINT_ITEMS.filter(i => i.kind === tab).map(item => {
        const owned = wallet?.owned.includes(item.id), active = wallet?.equipped[item.kind] === item.id;
        return <article key={item.id} className={styles.item}><button type="button" className={styles.sample} onClick={() => equipped(item.kind, item.id)} aria-label={`${item.name} 미리보기`}><ItemSample item={item} /></button><h2>{item.name}</h2><p>{item.detail}</p><div className={styles.itemFoot}><b>{item.price}P{owned && <small className="block text-[9px] font-normal text-slate-400 mt-1">보유 중 · 재적용 무료</small>}</b><button type="button" disabled={busy || !wallet || active || (!owned && wallet.balance < item.price)} onClick={() => owned ? void act({ action: "equip", itemId: item.id }) : setConfirm(item)}>{active ? <><Check size={13} />사용 중</> : owned ? "적용" : "구매"}</button></div></article>;
      })}</section></>}
    </div>
    {showGift && wallet && <PointGiftDialog balance={wallet.balance} color={wallet.walletColor} onClose={() => setShowGift(false)} onSent={(data, name, amount) => { setWallet(data); setWalletColorDraft(data.walletColor || "navy"); setNotice(`${name}에게 ${amount}P를 선물했어!`); }} />}
    {confirm && <div className={styles.overlay}><section role="dialog" aria-modal="true" aria-label="P 사용 확인" className={styles.confirm} onKeyDown={e => { if (e.key === "Escape" && !busy) setConfirm(null); }}><button type="button" disabled={busy} aria-label="닫기" onClick={() => setConfirm(null)} className={styles.close}><X size={20} /></button><Coins size={30} /><h2>{busy ? "잠시만 기다려 줘" : confirm === "ai" ? "AI 프로필을 만들까?" : `${confirm.name} 구매할까?`}</h2><p><b>{confirm === "ai" ? AI_PROFILE_PRICE : confirm.price}P</b>{busy ? " 사용 요청을 처리 중이야." : "가 차감돼."}</p>{!busy && <small>현재 {wallet?.balance}P → 사용 후 {(wallet?.balance || 0) - (confirm === "ai" ? AI_PROFILE_PRICE : confirm.price)}P</small>}{busy && <PointPaymentAnimation generating={confirm === "ai"} color={wallet?.walletColor} />}{!busy && <div><button type="button" disabled={busy} onClick={() => setConfirm(null)}>취소</button><button autoFocus type="button" disabled={busy} onClick={() => { if (confirm === "ai") { if (!requestId.current) requestId.current = crypto.randomUUID(); void act({ action: "generate", requestId: requestId.current, prompt }); } else void act({ action: "buy", itemId: confirm.id }); }}>{busy ? "처리 중…" : "확인"}</button></div>}</section></div>}
  </main>;
}

function ItemSample({ item }: { item: Item }) {
  if (item.kind === "frame") return <span className="points-avatar" data-frame={item.id} style={{ width: 62, height: 62 }}><img src="/wag.png" alt="" style={{ objectFit: "contain" }} /></span>;
  if (item.kind === "nickname") return <span className="points-name" data-effect={item.id} style={{ fontSize: 22, fontWeight: 650 }}>WAGIE</span>;
  if (item.kind === "duck") return <span style={{ width: 60, height: 55, position: "relative" }}><DuckBadge outfit={item.id} /></span>;
  if (item.kind === "bubble") return <span className={styles.bubble} data-texture={item.id} style={EXTRA_BUBBLE_TEXTURES[item.id]}>안녕, 와기!</span>;
  return <span className={styles.backgroundSample}><ProfileBackdrop value={item.id} /><span>WAGIE.</span></span>;
}
