"use client";
import { useRef, useState } from "react";
import { ArrowUp, Coins, GripHorizontal } from "lucide-react";
import styles from "./PointWalletCard.module.css";
import { walletColor } from "@/lib/wallet-colors";

export default function PointWalletCard({ balance, nickname, color }: { balance: number | null; nickname: string; color?: string }) {
  const palette = walletColor(color);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const value = useRef(0);
  const drag = useRef<{ id: number; y: number; start: number } | null>(null);
  const change = (next: number) => { value.current = Math.max(0, Math.min(1, next)); setProgress(value.current); };
  const finish = (cancelled = false) => {
    if (!drag.current) return;
    const target = cancelled ? drag.current.start : value.current >= .5 ? 1 : 0;
    drag.current = null; setDragging(false); change(target);
  };
  return <div className={styles.stage} style={{ "--open": progress, "--wallet-top": palette.top, "--wallet-bottom": palette.bottom, "--wallet-ink": palette.ink, "--wallet-muted": palette.muted, "--motion": dragging ? "none" : "transform .48s cubic-bezier(.2,.8,.2,1),opacity .3s" } as React.CSSProperties}>
    <div className={styles.glow} />
    <div className={styles.back} />
    <div className={styles.card} aria-hidden={progress < .5}><span className={styles.cardTop}><Coins size={18} />AVAILABLE POINTS</span><strong>{balance === null ? "—" : balance.toLocaleString()}<small>P</small></strong><span className={styles.cardBottom}>{nickname}<small>YOUR LITTLE TREASURY</small></span></div>
    <div className={styles.pocket}><span>WAGIE PRIVATE COLLECTION</span><i /></div>
    <div role="slider" tabIndex={0} aria-label="P 지갑 덮개 · 위로 끌어 열고 아래로 끌어 닫기" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-valuetext={progress >= .5 ? "열림" : "닫힘"} className={styles.cover}
      onPointerDown={e => { if (e.pointerType === "mouse" && e.button !== 0) return; e.preventDefault(); drag.current = { id: e.pointerId, y: e.clientY, start: value.current }; setDragging(true); e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={e => { if (drag.current?.id !== e.pointerId) return; change(drag.current.start + (drag.current.y - e.clientY) / 140); }}
      onPointerUp={e => { if (drag.current?.id !== e.pointerId) return; finish(); e.currentTarget.releasePointerCapture(e.pointerId); }}
      onPointerCancel={() => finish(true)} onLostPointerCapture={() => finish(true)}
      onKeyDown={e => { if (["ArrowUp", "ArrowRight", "Home", "ArrowDown", "ArrowLeft", "End", "Enter", " "].includes(e.key)) { e.preventDefault(); if (e.key === "Home") change(0); else if (e.key === "End") change(1); else if (["ArrowUp", "ArrowRight"].includes(e.key)) change(value.current + .1); else if (["ArrowDown", "ArrowLeft"].includes(e.key)) change(value.current - .1); else change(value.current >= .5 ? 0 : 1); } }}>
      <span className={styles.stitch} /><span className={styles.brand}>WAGIE<span>POINT WALLET</span></span><span className={styles.coin}>P</span><span className={styles.clasp}><i /></span><GripHorizontal size={24} className={styles.grip} aria-hidden="true" />
    </div>
    <p className={styles.hint}><ArrowUp size={12} />위로 끌어 열기 · 아래로 끌어 닫기</p>
  </div>;
}
