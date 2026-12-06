"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword, setPersistence, browserLocalPersistence, browserSessionPersistence } from "firebase/auth";
import { auth, db } from "../firebase";
import { doc, getDoc } from "firebase/firestore";
import { ArrowRight, Mail, LoaderCircle } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import { AuthInput, AuthPasswordInput } from "@/components/AuthInput";
import styles from "@/app/welcome.module.css";
import { signInWithApple } from "@/lib/apple-sign-in";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [keepLogin, setKeepLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [appleLoading, setAppleLoading] = useState(false);
  const submitting = useRef(false);

  const handleAppleLogin = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setError(""); setAppleLoading(true);
    try {
      await setPersistence(auth, keepLogin ? browserLocalPersistence : browserSessionPersistence);
      const user = await signInWithApple();
      const userDoc = await getDoc(doc(db, "users", user.uid));
      router.replace(userDoc.exists() ? "/home" : "/signup?apple=1");
    } catch (err: any) {
      if (!/cancel/i.test(err?.message || "") && err?.code !== "auth/popup-closed-by-user") {
        setError("Apple 로그인에 실패했어. 다시 시도해 줘.");
      }
    } finally {
      submitting.current = false; setAppleLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError("");
    setLoading(true);
    try {
      await setPersistence(auth, keepLogin ? browserLocalPersistence : browserSessionPersistence);
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const userDoc = await getDoc(doc(db, "users", userCredential.user.uid));
      if (userDoc.exists()) alert(`${userDoc.data().nickname}님 환영합니다!`);
      router.push("/home");
    } catch {
      setError("이메일 또는 비밀번호가 올바르지 않아요.");
    } finally {
      submitting.current = false; setLoading(false);
    }
  };

  return <AuthShell mode="login" title="다시 만나서 반가워요" description="이야기를 이어갈 준비가 됐나요?">
    <div className={styles.socialRow}>
      <button type="button" disabled={loading || appleLoading} onClick={handleAppleLogin} className={styles.appleButton}>
        {appleLoading ? <LoaderCircle className={styles.spinner} size={18}/> : <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M16.365 1.43c0 1.14-.47 2.2-1.17 2.98-.78.9-2.07 1.6-3.12 1.5-.13-1.1.42-2.25 1.15-3 .78-.87 2.16-1.52 3.14-1.48zm2.96 17.1c-.4.92-.6 1.33-1.12 2.14-.72 1.12-1.74 2.52-3 2.53-1.12.02-1.41-.73-2.93-.72-1.52.01-1.84.74-2.96.72-1.26-.02-2.22-1.27-2.94-2.39-2.02-3.12-2.23-6.78-.98-8.73.88-1.38 2.28-2.19 3.6-2.19 1.34 0 2.18.74 3.29.74 1.08 0 1.73-.74 3.28-.74 1.17 0 2.42.64 3.3 1.74-2.9 1.59-2.43 5.73.46 6.9z"/></svg>}
        Apple로 계속하기
      </button>
    </div>
    <div className={styles.socialDivider}>또는</div>
    <form onSubmit={handleLogin} onKeyDown={event => { if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault(); }} className={styles.form} aria-busy={loading}>
      <AuthInput id="login-email" name="email" label="이메일" type="email" autoComplete="username" placeholder="name@example.com" icon={<Mail size={17} strokeWidth={1.6}/>} value={email} onChange={event => setEmail(event.target.value)} disabled={loading} required />
      <AuthPasswordInput id="login-password" name="password" label="비밀번호" autoComplete="current-password" placeholder="비밀번호를 입력해 주세요" value={password} onChange={event => setPassword(event.target.value)} disabled={loading} required />
      <button type="button" role="switch" aria-checked={keepLogin} disabled={loading} onClick={() => setKeepLogin(value => !value)} className={styles.keepLogin}><span className={styles.switchTrack} data-on={keepLogin}><span/></span>로그인 상태 유지</button>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <button type="submit" disabled={loading} className={styles.submit}>{loading ? <><LoaderCircle className={styles.spinner} size={18}/>로그인 중이에요</> : <>로그인<ArrowRight size={18}/></>}</button>
    </form>
    <p className={styles.formBottom}>아직 계정이 없나요?<Link href="/signup">회원가입</Link></p>
  </AuthShell>;
}
