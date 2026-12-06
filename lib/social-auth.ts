import { Capacitor } from "@capacitor/core";
import { GoogleAuthProvider, signInWithPopup, type User } from "firebase/auth";
import { auth } from "@/app/firebase";
import { signInWithApple } from "@/lib/apple-sign-in";

export type SocialProvider = "google" | "apple";

export async function socialSignIn(provider: SocialProvider): Promise<User> {
  if (provider === "apple") return signInWithApple();
  // Google disallows authentication inside embedded webviews. Do not open a broken flow.
  if (Capacitor.isNativePlatform()) throw Error("구글 앱 로그인은 네이티브 인증 설정과 앱 업데이트가 필요해. 현재는 브라우저에서 이용해 줘.");
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: "select_account" });
  return (await signInWithPopup(auth, google)).user;
}

export function socialAuthMessage(error: unknown): string {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(code)) return "";
  if (code === "auth/account-exists-with-different-credential") return "같은 이메일로 가입한 계정이 있어. 기존 로그인 방법으로 로그인해 줘. 계정은 자동으로 합치지 않아.";
  if (code === "auth/operation-not-allowed") return "이 로그인 제공자의 Firebase 설정이 아직 완료되지 않았어.";
  if (code === "auth/unauthorized-domain") return "현재 웹사이트가 Firebase 로그인 허용 도메인에 등록되지 않았어.";
  if (code === "auth/popup-blocked") return "로그인 팝업이 차단됐어. 팝업을 허용하고 다시 눌러 줘.";
  if (code === "auth/network-request-failed") return "로그인 서버에 연결하지 못했어. 연결을 확인하고 다시 시도해 줘.";
  return error instanceof Error && !code ? error.message : "소셜 로그인을 마치지 못했어. 다시 시도해 줘.";
}
