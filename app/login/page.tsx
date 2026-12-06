"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword, sendPasswordResetEmail, setPersistence, browserLocalPersistence, browserSessionPersistence } from "firebase/auth";
import { auth, db } from "../firebase";
import { doc, getDoc } from "firebase/firestore";
import { ArrowRight, Mail, LoaderCircle } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import { AuthInput, AuthPasswordInput } from "@/components/AuthInput";
import styles from "@/app/welcome.module.css";
import SocialAuthButtons from "@/components/SocialAuthButtons";
import type { User } from "firebase/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
      await setPersistence(auth, keepLogin ? browserLocalPersistence : browserSessionPersistence);
      const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const userDoc = await getDoc(doc(db, "users", userCredential.user.uid));
      if (userDoc.exists()) alert(`${userDoc.data().nickname}님 환영합니다!`);
      router.push(userDoc.exists() ? "/home" : "/signup?social=1");
    } catch (cause) {
      const code = (cause as { code?: string })?.code;
      if (code === "auth/too-many-requests") setError("로그인 시도가 많아요. 잠시 후 다시 시도해 주세요.");
      else if (code === "auth/network-request-failed") setError("연결을 확인한 뒤 다시 시도해 주세요.");
      else if (code?.startsWith("auth/")) setError("이메일 또는 비밀번호를 확인해 주세요. 구글·애플 로그인 후 이메일 로그인이 안 되면 아래에서 비밀번호를 재설정해 주세요.");
      else setError("로그인 후 계정 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      submitting.current = false; setLoading(false);
    }
  };

  const resetPassword = async () => {
    if (resetBusy || submitting.current || socialBusy) return;
    const address = email.trim();
    setError(""); setResetNotice("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) { setError("위에 가입한 이메일 주소를 먼저 입력해 주세요."); return; }
    setResetBusy(true);
    try {
      await sendPasswordResetEmail(auth, address);
      setResetNotice("해당 이메일로 가입한 계정이 있다면 재설정 메일이 발송돼요. 스팸함도 확인해 주세요. 메일에서 새 비밀번호를 정한 뒤 이메일로 로그인할 수 있어요.");
    } catch (cause) {
      const code = (cause as { code?: string })?.code;
      if (code === "auth/user-not-found") setResetNotice("해당 이메일로 가입한 계정이 있다면 재설정 메일이 발송돼요. 스팸함도 확인해 주세요.");
      else setError(code === "auth/too-many-requests" ? "요청이 많아요. 잠시 후 다시 시도해 주세요." : "재설정 메일을 보내지 못했어요. 이메일 주소와 연결을 확인해 주세요.");
    } finally { setResetBusy(false); }
  };

  return <AuthShell mode="login" title="다시 만나서 반가워요" description="이야기를 이어갈 준비가 됐나요?">
    <SocialAuthButtons onSuccess={handleSocialLogin} keepLogin={keepLogin} disabled={loading || socialBusy} onBusyChange={setSocialBusy}/>
    <form onSubmit={handleLogin} onKeyDown={event => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }} className={styles.form} aria-busy={loading}>
      <AuthInput id="login-email" name="email" label="이메일" type="email" autoComplete="username" placeholder="name@example.com" icon={<Mail size={17} strokeWidth={1.6}/>} value={email} onChange={event => setEmail(event.target.value)} disabled={loading || socialBusy} required />
      <AuthPasswordInput id="login-password" name="password" label="비밀번호" autoComplete="current-password" placeholder="비밀번호를 입력해 주세요" value={password} onChange={event => setPassword(event.target.value)} disabled={loading || socialBusy} required />
      <button type="button" role="switch" aria-checked={keepLogin} disabled={loading || socialBusy} onClick={() => setKeepLogin(value => !value)} className={styles.keepLogin}><span className={styles.switchTrack} data-on={keepLogin}><span/></span>로그인 상태 유지</button>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {resetNotice && <p role="status" className="rounded-2xl bg-sky-50 px-4 py-3 text-sm leading-relaxed text-sky-800">{resetNotice}</p>}
      <button type="button" onClick={() => void resetPassword()} disabled={loading || socialBusy || resetBusy} className="self-end text-sm text-sky-700 underline-offset-4 hover:underline disabled:opacity-50">{resetBusy ? "메일 보내는 중…" : "비밀번호를 잊었거나 이메일 로그인이 안 되나요?"}</button>
      <button type="submit" disabled={loading || socialBusy} className={styles.submit}>{loading ? <><LoaderCircle className={styles.spinner} size={18}/>로그인 중이에요</> : <>로그인<ArrowRight size={18}/></>}</button>
    </form>
    <p className={styles.formBottom}>아직 계정이 없나요?<Link href="/signup">회원가입</Link></p>
  </AuthShell>;
}
