import { GoogleAuthProvider, linkWithCredential, signInWithCustomToken, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { auth } from "@/app/firebase";

type GoogleWindow = Window & { google?: { accounts: { oauth2: { initTokenClient(options: {
  client_id: string; scope: string; prompt: string;
  callback: (result: { access_token?: string; error?: string }) => void;
  error_callback: (error: { type?: string }) => void;
}): { requestAccessToken(): void } } } } };
let preparation: Promise<string> | undefined;
export function prepareGoogleLogin() {
  if (preparation) return preparation;
  preparation = Promise.all([
    fetch("/api/auth/google", { cache: "no-store" }).then(async r => { const d = await r.json(); if (!r.ok || !d.clientId) throw Error(d.error || "구글 로그인 설정을 불러오지 못했어요."); return d.clientId as string; }),
    new Promise<void>((resolve, reject) => {
      if ((window as GoogleWindow).google?.accounts.oauth2) { resolve(); return; }
      const script = document.createElement("script"); script.src = "https://accounts.google.com/gsi/client"; script.async = true;
      script.onload = () => resolve(); script.onerror = () => { script.remove(); reject(Error("구글 로그인에 연결하지 못했어요.")); };
      document.head.appendChild(script);
    }),
  ]).then(([clientId]) => clientId).catch(error => { preparation = undefined; throw error; });
  return preparation;
}

export class GooglePasswordRequired extends Error {
  constructor(public email: string, public accessToken: string) { super("기존 계정의 비밀번호를 확인해 주세요."); }
}

async function linkGoogle(accessToken: string, user: User) {
  if (!user.providerData.some(provider => provider.providerId === "google.com")) {
    await linkWithCredential(user, GoogleAuthProvider.credential(null, accessToken));
  }
  return user;
}

export function startGoogleLogin(clientId: string): Promise<User> {
  return new Promise((resolve, reject) => {
    const google = (window as GoogleWindow).google;
    if (!google) { reject(Error("구글 로그인 연결을 다시 시도해 주세요.")); return; }
    google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: "openid email profile", prompt: "select_account",
      error_callback: () => reject(Error("구글 로그인 창이 닫혔거나 차단됐어요. 다시 눌러 주세요.")),
      callback: result => {
        if (!result.access_token || result.error) { reject(Error("구글 인증을 마치지 못했어요.")); return; }
        const accessToken = result.access_token;
        void (async () => {
          const r = await fetch("/api/auth/google", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessToken }) });
          const d = await r.json();
          if (!r.ok) throw Error(d.error);
          if (d.needsPassword) throw new GooglePasswordRequired(d.email, accessToken);
          if (typeof d.token !== "string") throw Error("로그인 응답을 확인하지 못했어요.");
          const { user } = await signInWithCustomToken(auth, d.token);
          try { return await linkGoogle(accessToken, user); }
          catch (error) { await signOut(auth); throw error; }
        })().then(resolve, reject);
      },
    }).requestAccessToken();
  });
}

export async function connectGoogleWithPassword(pending: GooglePasswordRequired, password: string) {
  const { user } = await signInWithEmailAndPassword(auth, pending.email, password);
  try {
    if (user.email?.toLowerCase() !== pending.email.toLowerCase()) throw Error("인증한 이메일이 일치하지 않아요.");
    return await linkGoogle(pending.accessToken, user);
  } catch (error) { await signOut(auth); throw error; }
}
