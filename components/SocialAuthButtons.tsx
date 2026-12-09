"use client";

import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { browserLocalPersistence, browserSessionPersistence, setPersistence, type User } from "firebase/auth";
import { auth } from "@/app/firebase";
import { socialAuthMessage, socialSignIn, type SocialProvider } from "@/lib/social-auth";
import { connectGoogleWithPassword, GooglePasswordRequired, prepareGoogleLogin } from "@/lib/google-login";
import { firebaseTotpChallenge } from "@/lib/firebase-totp";
import styles from "./social-auth.module.css";

export default function SocialAuthButtons({ onSuccess, disabled = false, keepLogin = true, onBusyChange }: {
  onSuccess: (user: User) => Promise<void>; disabled?: boolean; keepLogin?: boolean; onBusyChange?: (busy: boolean) => void;
}) {
  const [busy, setBusy] = useState<SocialProvider | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState({ google: true, apple: false });
  const [native, setNative] = useState(false);
  const [showSocial, setShowSocial] = useState(false);
  const [googleClientId, setGoogleClientId] = useState("");
  const [pending, setPending] = useState<GooglePasswordRequired | null>(null);
  const [password, setPassword] = useState("");
  const [confirmCode, setConfirmCode] = useState<((code: string) => Promise<User>) | null>(null);
  const [code, setCode] = useState("");
  const locked = useRef(false);
  const showChallenge = (error: unknown) => {
    try {
      const challenge = firebaseTotpChallenge(auth, error);
      if (!challenge) return false;
      setConfirmCode(() => challenge);
      setPending(null); setPassword(""); setCode(""); setError("");
      return true;
    } catch (cause) { setError(socialAuthMessage(cause)); return true; }
  };
  useEffect(() => {
    if (Capacitor.getPlatform() === "ios") return;
    setShowSocial(true);
    let active = true;
    setNative(Capacitor.isNativePlatform());
    if (!Capacitor.isNativePlatform()) void prepareGoogleLogin().then(id => { if (active) setGoogleClientId(id); }).catch(() => { if (active) setError("구글 연결 준비에 실패했어요. 페이지를 새로고침해 주세요."); });
    void fetch("/api/auth/social/status", { cache: "no-store" }).then(async response => {
      if (!response.ok) return;
      const status = await response.json();
      if (active) setReady({ google: status.google === true, apple: status.apple === true });
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  const start = async (provider: SocialProvider) => {
    if (disabled || locked.current || !ready[provider] || (native && provider !== "apple")) return;
    locked.current = true; setBusy(provider); setError(""); onBusyChange?.(true);
    try {
      await setPersistence(auth, keepLogin ? browserLocalPersistence : browserSessionPersistence);
      await onSuccess(await socialSignIn(provider, googleClientId));
    } catch (e) {
      if (e instanceof GooglePasswordRequired) { setPending(e); setPassword(""); }
      else if (!showChallenge(e)) setError(socialAuthMessage(e));
    }
    finally { locked.current = false; setBusy(null); onBusyChange?.(false); }
  };
  const connect = async (event: React.FormEvent) => {
    event.preventDefault(); if (!pending || locked.current) return;
    locked.current = true; setBusy("google"); onBusyChange?.(true); setError("");
    try { const user = await connectGoogleWithPassword(pending, password); setPending(null); setPassword(""); await onSuccess(user); }
    catch (error) { if (!showChallenge(error)) setError("연결하지 못했어요. 기존 비밀번호를 확인해 주세요. 인증이 만료됐다면 취소 후 구글 로그인을 다시 눌러 주세요."); }
    finally { locked.current = false; setBusy(null); onBusyChange?.(false); }
  };
  if (!showSocial) return null;
  return <div className={styles.section}>
    {confirmCode && <form className="space-y-2 rounded-xl bg-sky-50 p-3 text-sm text-slate-800" onSubmit={async event => {
      event.preventDefault();
      if (locked.current || !/^\d{6}$/.test(code)) return;
      locked.current = true; setBusy("apple"); onBusyChange?.(true);
      try { await onSuccess(await confirmCode(code)); setConfirmCode(null); }
      catch { setError("인증 앱의 최신 코드를 확인해 주세요."); }
      finally { locked.current = false; setBusy(null); onBusyChange?.(false); }
    }}>
      <label className="block">인증 앱의 6자리 번호
        <input className="mt-1 w-full rounded-lg border border-sky-200 bg-white px-3 py-2" autoComplete="one-time-code" inputMode="numeric"
          maxLength={6} pattern="[0-9]{6}" value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} disabled={!!busy} required />
      </label>
      <div className="flex gap-2"><button type="submit" className="rounded-lg bg-sky-700 px-3 py-2 text-white" disabled={!!busy}>인증 확인</button>
        <button type="button" className="px-3 py-2" disabled={!!busy} onClick={() => { setConfirmCode(null); setError(""); }}>취소</button></div>
    </form>}
    {!confirmCode && <div className={styles.buttons} aria-busy={!!busy}>
      <button type="button" disabled={disabled || !!busy || !!pending || !ready.google || !googleClientId || native} onClick={() => void start("google")} className={styles.google}><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19"><path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z"/><path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.13H3.07v2.59A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.41 13.91a6 6 0 0 1 0-3.82V7.5H3.07a10 10 0 0 0 0 9l3.34-2.59Z"/><path fill="#EA4335" d="M12 5.96c1.47 0 2.79.51 3.82 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.5l3.34 2.59C7.2 7.72 9.4 5.96 12 5.96Z"/></svg>{busy === "google" ? "연결 중…" : native ? "Google · 앱 연결 준비 중" : (!ready.google || !googleClientId) ? "Google · 연결 준비 중" : "Google로 계속하기"}</button>
      <button type="button" disabled={disabled || !!busy || !!pending || !ready.apple} onClick={() => void start("apple")} className={styles.apple}><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="currentColor"><path d="M16.4 1.4c0 1.2-.5 2.2-1.2 3-.8.9-2.1 1.6-3.1 1.5-.2-1.1.4-2.3 1.1-3 .8-.9 2.2-1.5 3.2-1.5ZM19.3 18.5c-.4.9-.6 1.3-1.1 2.1-.7 1.1-1.7 2.6-3 2.6-1.1 0-1.4-.8-2.9-.7-1.5 0-1.9.7-3 .7-1.3 0-2.2-1.3-2.9-2.4-2-3.1-2.3-6.8-1-8.7.9-1.4 2.3-2.2 3.6-2.2s2.2.7 3.3.7 1.7-.7 3.3-.7c1.1 0 2.4.6 3.3 1.7-2.9 1.6-2.5 5.7.4 6.9Z"/></svg>{busy === "apple" ? "연결 중…" : !ready.apple ? "Apple · 연결 준비 중" : "Apple로 계속하기"}</button>
    </div>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    {pending && <form onSubmit={connect} className="mt-4 space-y-3 rounded-2xl border border-sky-100 bg-sky-50 p-4">
      <p className="text-sm font-semibold text-slate-800">기존 계정을 안전하게 연결할게요</p>
      <p className="break-all text-xs text-slate-600">{pending.email}</p>
      <p className="text-xs leading-relaxed text-slate-500">와기에서 쓰던 비밀번호를 확인하면 이메일 로그인은 유지하면서 구글도 연결돼요.</p>
      <input aria-label="기존 계정 비밀번호" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required disabled={!!busy} className="w-full rounded-xl border border-sky-100 bg-white p-3 text-sm" placeholder="기존 와기 비밀번호" />
      <div className="flex gap-2"><button type="button" disabled={!!busy} onClick={() => { setPending(null); setPassword(""); setError(""); }} className="flex-1 rounded-xl bg-white p-3 text-sm">취소</button><button disabled={!!busy || !password} className="flex-1 rounded-xl bg-sky-500 p-3 text-sm text-white">{busy ? "확인 중…" : "확인하고 연결"}</button></div>
    </form>}
    <div className={styles.divider}><span/>또는 이메일로 계속하기<span/></div>
  </div>;
}
