import { Capacitor } from "@capacitor/core";
import { SignInWithApple } from "@capacitor-community/apple-sign-in";
import { OAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup, revokeAccessToken, signInWithCredential, signInWithPopup, type User } from "firebase/auth";
import { auth } from "@/app/firebase";

const APPLE_BUNDLE_ID = "com.WAGIE.app";

function randomNonce(length = 32) {
  const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
  const values = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(values, v => chars[v % chars.length]).join("");
}

async function sha256Hex(input: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

function appleProvider() {
  const provider = new OAuthProvider("apple.com");
  provider.addScope("email");
  provider.addScope("name");
  return provider;
}

async function nativeCredential(provider: OAuthProvider) {
  if (!Capacitor.isPluginAvailable("SignInWithApple")) {
    throw Error("이 iOS 빌드에 Apple 로그인 연결이 없어요. 최신 버전으로 업데이트해 주세요.");
  }
  const rawNonce = randomNonce();
  const { response } = await SignInWithApple.authorize({
    clientId: APPLE_BUNDLE_ID,
    redirectURI: "https://www.wagie.net/login",
    scopes: "email name",
    nonce: await sha256Hex(rawNonce),
  });
  if (!response?.identityToken) throw Error("Apple이 로그인 인증 정보를 반환하지 않았어요. 다시 시도해 주세요.");
  return provider.credential({ idToken: response.identityToken, rawNonce });
}

export async function signInWithApple(): Promise<User> {
  const provider = appleProvider();
  const result = Capacitor.getPlatform() === "ios"
    ? await signInWithCredential(auth, await nativeCredential(provider))
    : await signInWithPopup(auth, provider);
  return result.user;
}

export async function confirmAppleAccountDeletion(user: User) {
  const provider = appleProvider();
  if (Capacitor.getPlatform() === "ios") {
    await reauthenticateWithCredential(user, await nativeCredential(provider));
    return false;
  }
  const result = await reauthenticateWithPopup(user, provider);
  const accessToken = OAuthProvider.credentialFromResult(result)?.accessToken;
  if (!accessToken) return false;
  try {
    await revokeAccessToken(auth, accessToken);
    return true;
  } catch {
    return false;
  }
}
