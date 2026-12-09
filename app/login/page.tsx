"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithCustomToken, signInWithEmailAndPassword, sendPasswordResetEmail, setPersistence, browserLocalPersistence, browserSessionPersistence } from "firebase/auth";
import { auth, db } from "../firebase";
import { doc, getDoc } from "firebase/firestore";
import { ArrowRight, AtSign, Mail, LoaderCircle, ShieldCheck } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import { AuthInput, AuthPasswordInput } from "@/components/AuthInput";
import styles from "@/app/welcome.module.css";
import SocialAuthButtons from "@/components/SocialAuthButtons";
import type { User } from "firebase/auth";
import { normalizeLoginId } from "@/lib/login-id";
import { firebaseTotpChallenge } from "@/lib/firebase-totp";

type ConfirmCode = (code: string) => Promise<User>;
type LoginChallenge = { challenge: string; enrollmentId: string };

async function exchangeIdLogin(body: object): Promise<{ customToken: string } | LoginChallenge> {
  const reply = await fetch("/api/auth/id-login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), cache: "no-store",
  });
  const data = await reply.json();
  if (!reply.ok) throw Error(data.error || "아이디 로그인을 완료하지 못했어요.");
  if (typeof data.customToken === "string") return { customToken: data.customToken };
  if (typeof data.challenge === "string" && typeof data.enrollmentId === "string") {
    return { challenge: data.challenge, enrollmentId: data.enrollmentId };
  }
  throw Error("아이디 로그인을 완료하지 못했어요.");
}

export default function LoginPage() {
  const router = useRouter();
  const [loginId, setLoginId] = useState("");
  const [email, setEmail] = useState("");
  const [useEmail, setUseEmail] = useState(false);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [confirmCode, setConfirmCode] = useState<ConfirmCode | null>(null);
  const [error, setError] = useState("");
  const [keepLogin, setKeepLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetNotice, setResetNotice] = useState("");
  const submitting = useRef(false);

  const handleSocialLogin = async (user: User) => {
    const userDoc = await getDoc(doc(db, "users", user.uid));
    router.replace(userDoc.exists() ? "/home" : "/signup?social=1");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current || socialBusy) return;
    submitting.current = true;
    setError("");
    setResetNotice("");
    setLoading(true);
    try {
      if (confirmCode) {
        if (!/^\d{6}$/.test(code)) throw Error("인증 앱의 6자리 번호를 입력해 주세요.");
        await handleSocialLogin(await confirmCode(code));
        return;
      }
      await setPersistence(auth, keepLogin ? browserLocalPersistence : browserSessionPersistence);
      if (useEmail || loginId.includes("@")) {
        const address = (useEmail ? email : loginId).trim();
        await handleSocialLogin((await signInWithEmailAndPassword(auth, address, password)).user);
        return;
      }
      const id = normalizeLoginId(loginId);
      if (!id) throw Error("아이디 또는 비밀번호를 확인해 주세요.");
      const result = await exchangeIdLogin({ loginId: id, password });
      if ("customToken" in result) {
        await handleSocialLogin((await signInWithCustomToken(auth, result.customToken)).user);
        return;
      }
      setPassword("");
      setConfirmCode(() => async (verificationCode: string) => {
        const completed = await exchangeIdLogin({ step: "totp", loginId: id, code: verificationCode, ...result });
        if (!("customToken" in completed)) throw Error("인증을 완료하지 못했어요. 다시 로그인해 주세요.");
        return (await signInWithCustomToken(auth, completed.customToken)).user;
      });
    } catch (cause) {
      const authCode = (cause as { code?: string })?.code;
      if (authCode === "auth/multi-factor-auth-required") {
        try { setConfirmCode(() => firebaseTotpChallenge(auth, cause)); setPassword(""); }
        catch (error) { setError((error as Error).message); }
      } else if (authCode === "auth/too-many-requests") setError("로그인 시도가 많아요. 잠시 후 다시 시도해 주세요.");
      else if (authCode === "auth/network-request-failed") setError("연결을 확인한 뒤 다시 시도해 주세요.");
      else if (confirmCode && authCode?.startsWith("auth/")) setError("인증번호가 맞지 않거나 인증 시간이 지났어요.");
      else if (authCode?.startsWith("auth/")) setError("로그인 정보와 비밀번호를 확인해 주세요.");
      else setError(cause instanceof Error ? cause.message : "로그인을 완료하지 못했어요. 다시 시도해 주세요.");
    } finally {
      submitting.current = false; setLoading(false);
    }
  };

  const resetPassword = async () => {
    if (resetBusy || submitting.current || socialBusy) return;
    const address = (useEmail ? email : loginId.includes("@") ? loginId : email).trim();
    setError(""); setResetNotice("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setUseEmail(true);
      setError("가입할 때 사용한 이메일을 입력한 뒤 비밀번호 재설정을 눌러 주세요.");
      return;
    }
    setResetBusy(true);
    try {
      await sendPasswordResetEmail(auth, address);
      setResetNotice("해당 이메일로 가입한 계정이 있다면 재설정 메일이 발송돼요. 스팸함도 확인해 주세요.");
    } catch (cause) {
      const code = (cause as { code?: string })?.code;
      if (code === "auth/user-not-found") setResetNotice("해당 이메일로 가입한 계정이 있다면 재설정 메일이 발송돼요. 스팸함도 확인해 주세요.");
      else setError(code === "auth/too-many-requests" ? "요청이 많아요. 잠시 후 다시 시도해 주세요." : "재설정 메일을 보내지 못했어요. 이메일 주소와 연결을 확인해 주세요.");
    } finally { setResetBusy(false); }
  };

  return <AuthShell mode="login" title="다시 만나서 반가워요" description="이야기를 이어갈 준비가 됐나요?">
    {!confirmCode && <SocialAuthButtons onSuccess={handleSocialLogin} keepLogin={keepLogin} disabled={loading || socialBusy} onBusyChange={setSocialBusy}/>}
    <form onSubmit={handleLogin} onKeyDown={event => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }} className={styles.form} aria-busy={loading}>
      {confirmCode ? <>
        <p className={styles.fieldHint}>인증 앱에 표시된 와기 인증번호를 입력해 주세요.</p>
        <AuthInput id="login-totp" name="one-time-code" label="인증번호" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"
          maxLength={6} icon={<ShieldCheck size={17} />} value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} disabled={loading} required />
      </> : <>
      {useEmail ? <AuthInput id="login-email" name="email" label="가입 이메일" type="email" autoComplete="username" placeholder="name@example.com" icon={<Mail size={17} strokeWidth={1.6}/>} value={email} onChange={event => setEmail(event.target.value)} disabled={loading || socialBusy} required />
        : <AuthInput id="login-id" name="username" label="로그인 아이디 또는 이메일" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false}
          maxLength={254} placeholder="가입할 때 만든 아이디 또는 이메일" icon={<AtSign size={17} />} value={loginId} onChange={event => setLoginId(event.target.value)} disabled={loading || socialBusy} required />}
      <AuthPasswordInput id="login-password" name="password" label="비밀번호" autoComplete="current-password" placeholder="비밀번호를 입력해 주세요" value={password} onChange={event => setPassword(event.target.value)} disabled={loading || socialBusy} required />
      <button type="button" role="switch" aria-checked={keepLogin} disabled={loading || socialBusy} onClick={() => setKeepLogin(value => !value)} className={styles.keepLogin}><span className={styles.switchTrack} data-on={keepLogin}><span/></span>로그인 상태 유지</button>
      </>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {resetNotice && <p role="status" className="rounded-2xl bg-sky-50 px-4 py-3 text-sm leading-relaxed text-sky-800">{resetNotice}</p>}
      {confirmCode ? <button type="button" disabled={loading} className="self-end text-sm text-sky-700" onClick={() => { setConfirmCode(null); setCode(""); setError(""); }}>로그인 처음부터</button> :
        <div className="flex flex-wrap justify-end gap-x-4 gap-y-2 text-sm text-sky-700">
          <button type="button" disabled={loading || socialBusy} onClick={() => { setUseEmail(value => !value); setError(""); setResetNotice(""); }}>
            {useEmail ? "아이디로 로그인" : "기존 이메일로 로그인"}
          </button>
          <button type="button" onClick={() => void resetPassword()} disabled={loading || socialBusy || resetBusy}>
            {resetBusy ? "메일 보내는 중…" : "비밀번호 재설정"}
          </button>
        </div>}
      <button type="submit" disabled={loading || socialBusy} className={styles.submit}>{loading ? <><LoaderCircle className={styles.spinner} size={18}/>확인 중이에요</> : <>{confirmCode ? "인증 확인" : "로그인"}<ArrowRight size={18}/></>}</button>
    </form>
    <p className={styles.formBottom}>아직 계정이 없나요?<Link href="/signup">회원가입</Link></p>
  </AuthShell>;
}
