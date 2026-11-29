"use client";
import { CreditCard, LoaderCircle, Radio } from "lucide-react";
import styles from "./PointPaymentAnimation.module.css";
import { walletColor } from "@/lib/wallet-colors";

export default function PointPaymentAnimation({ generating = false, gifting = false, color }: { generating?: boolean; gifting?: boolean; color?: string }) {
  const palette = walletColor(color);
  return <div className={styles.payment} role="status" aria-live="polite" style={{ "--payment-top": palette.top, "--payment-bottom": palette.bottom, "--payment-ink": palette.ink } as React.CSSProperties}>
    <div className={styles.scene} aria-hidden="true"><div className={styles.trail} /><div className={styles.card}><span>WAGIE <b>P</b></span><CreditCard size={19} /><small>POINTS ONLY</small><i /></div><div className={styles.reader}><Radio size={15} /><span className={styles.light} /><div className={styles.slot} /><small>P TERMINAL</small></div><div className={styles.spark} /></div>
    <div className={styles.label}><LoaderCircle size={15} /><span>{generating ? "P 사용과 이미지 생성을 처리하고 있어…" : gifting ? "P 선물을 전달하고 있어…" : "P 결제를 처리하고 있어…"}</span></div>
    <p>{generating ? "사진이 완성될 때까지 잠시 기다려 줘." : "중복으로 차감되지 않게 확인하고 있어."}</p>
  </div>;
}
