"use client";

import { useEffect, useState } from "react";
import { multiFactor, onAuthStateChanged, sendEmailVerification, TotpMultiFactorGenerator, type TotpSecret, type User } from "firebase/auth";
import { QRCodeSVG } from "qrcode.react";
import Link from "next/link";
import BackButton from "@/components/BackButton";
import { AuthInput } from "@/components/AuthInput";
import { auth } from "@/app/firebase";
import { LOGIN_ID_PATTERN, LOGIN_ID_RULE, normalizeLoginId } from "@/lib/login-id";
import styles from "@/app/welcome.module.css";

async function idRequest(user: User, loginId?: string, signal?: AbortSignal) {
  const response = await fetch("/api/auth/login-id", {
    ...(loginId && { method: "POST", body: JSON.stringify({ loginId }) }),
    headers: { Authorization: `Bearer ${await user.getIdToken()}`, "Content-Type": "application/json" },
    cache: "no-store", signal,
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "로그인 설정을 확인하지 못했어요.");
  return data;
}

export default function LoginIdSettings() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [loginId, setLoginId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [secret, setSecret] = useState<TotpSecret | null>(null);
  const [code, setCode] = useState("");
  const [registered, setRegistered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let request: AbortController | undefined;
    const unsubscribe = onAuthStateChanged(auth, current => {
      request?.abort();
      setUser(current);
      setLoginId(null); setDraft(""); setSecret(null); setCode(""); setError(""); setNotice(""); setTotpEnabled(false);
      setRegistered(!!current && multiFactor(current).enrolledFactors.some(factor => factor.factorId === TotpMultiFactorGenerator.FACTOR_ID));
      setReady(!current);
      if (!current) return;
      const controller = new AbortController();
      request = controller;
      void idRequest(current, undefined, controller.signal).then(data => {
        if (!controller.signal.aborted) { setLoginId(data.loginId); setTotpEnabled(data.totpEnabled === true); }
      }).catch(cause => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "계정 설정을 확인하지 못했어요.");
      }).finally(() => { if (!controller.signal.aborted) setReady(true); });
    });
    return () => { request?.abort(); unsubscribe(); };
  }, []);

  const run = async (operation: (current: User) => Promise<void>) => {
    if (!user || busy) return;
    setBusy(true); setError(""); setNotice("");
    try { await operation(user); }
    catch (cause) {
      const errorCode = (cause as { code?: string })?.code;
      setError(errorCode === "auth/requires-recent-login" || errorCode === "auth/invalid-user-token"
        ? "안전을 위해 다시 로그인한 뒤 시도해 주세요."
        : errorCode === "auth/invalid-verification-code" ? "인증 앱의 최신 코드를 확인해 주세요."
        : cause instanceof Error ? cause.message : "요청을 처리하지 못했어요.");
    } finally { setBusy(false); }
  };

  return <main className="min-h-screen bg-sky-50 p-5 text-slate-800 sm:p-8">
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center gap-3"><BackButton className="rounded-lg bg-white px-3 py-2 text-sm">뒤로</BackButton><h1 className="text-xl font-bold">로그인 설정</h1></div>
      {!ready && <p role="status">불러오는 중…</p>}
      {ready && !user && <Link href="/login" className="text-sky-800 underline">로그인</Link>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-white px-4 py-3 text-sm">{notice}</p>}
      {ready && user && <>
        <section className="space-y-3 rounded-2xl border border-sky-100 bg-white p-5">
          <h2 className="font-semibold">로그인 아이디</h2>
          {loginId ? <p className="break-all text-sky-800">{loginId}</p> :
            <form className="space-y-3" onSubmit={event => { event.preventDefault(); void run(async current => {
              const id = normalizeLoginId(draft);
              if (!id) throw Error(LOGIN_ID_RULE);
              const data = await idRequest(current, id);
              if (auth.currentUser?.uid === current.uid) { setLoginId(data.loginId); setNotice("로그인 아이디를 등록했어요."); }
            }); }}>
              <AuthInput id="new-login-id" label="새 로그인 아이디" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20}
                pattern={LOGIN_ID_PATTERN} value={draft} onChange={event => setDraft(event.target.value)} required disabled={busy} />
              <p className="text-xs text-slate-600">{LOGIN_ID_RULE}</p>
              <button type="submit" className="rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy}>아이디 등록</button>
            </form>}
          {!user.providerData.some(provider => provider.providerId === "password") && <p className="text-sm text-slate-600">아이디와 비밀번호로 로그인하려면, 로그인 화면에서 가입 이메일로 비밀번호를 설정해 주세요.</p>}
        </section>
        {(totpEnabled || registered) && <section className="space-y-3 rounded-2xl border border-sky-100 bg-white p-5">
          <h2 className="font-semibold">2단계 인증</h2>
          {registered ? <p className="text-sm text-slate-600">인증 앱이 연결돼 있어요. 비밀번호 로그인 후 6자리 인증번호를 입력해요.</p> : secret ? <>
            <p className="text-sm">인증 앱에서 QR을 읽고, 와기 계정에 표시된 6자리 코드를 입력해 주세요.</p>
            <QRCodeSVG size={160} value={secret.generateQrCodeUrl(loginId || user.email || "와기 계정", "WAGIE")} />
            <p className="break-all font-mono text-xs">수동 입력 키 {secret.secretKey}</p>
            <form className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); void run(async current => {
              await multiFactor(current).enroll(TotpMultiFactorGenerator.assertionForEnrollment(secret, code), "와기 인증 앱");
              setRegistered(true); setSecret(null); setCode(""); setNotice("2단계 인증을 설정했어요.");
            }); }}>
              <AuthInput id="enroll-totp" label="인증번호" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
                value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} disabled={busy} required />
              <button type="submit" className="rounded-xl bg-sky-700 px-3 py-2 text-sm text-white" disabled={busy}>인증 확인</button>
              <button type="button" className="px-3 py-2 text-sm" disabled={busy} onClick={() => { setSecret(null); setCode(""); }}>취소</button>
            </form>
          </> : !user.providerData.some(provider => provider.providerId === "password") ? <p className="text-sm text-slate-600">비밀번호를 설정한 계정에서 인증 앱을 연결할 수 있어요.</p> :
            <button type="button" disabled={busy} className="rounded-xl bg-sky-700 px-4 py-2 text-sm text-white" onClick={() => void run(async current => {
              await current.reload();
              if (!current.emailVerified) {
                await sendEmailVerification(current);
                setNotice("이메일 확인 링크를 보냈어요. 이메일을 확인한 뒤 다시 눌러 주세요.");
                return;
              }
              const next = await TotpMultiFactorGenerator.generateSecret(await multiFactor(current).getSession());
              if (auth.currentUser?.uid === current.uid) setSecret(next);
            })}>인증 앱 연결</button>}
        </section>}
      </>}
    </div>
  </main>;
}
