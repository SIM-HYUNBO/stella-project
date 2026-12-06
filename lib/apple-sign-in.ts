import { Capacitor } from "@capacitor/core";
import { SignInWithApple } from "@capacitor-community/apple-sign-in";
import { OAuthProvider, signInWithCredential, signInWithPopup, type User } from "firebase/auth";
import { auth } from "@/app/firebase";

const APPLE_BUNDLE_ID = "com.WAGIE.app";

function randomNonce(length = 32) {
  const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-._";
  const values = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(values, v => chars[v % chars.length]).join("");
}

async function sha256Hex(input: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

export async function signInWithApple(): Promise<User> {
  const provider = new OAuthProvider("apple.com");
  provider.addScope("email");
  provider.addScope("name");

  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios") {
    const rawNonce = randomNonce();
    const hashedNonce = await sha256Hex(rawNonce);
    const { response } = await SignInWithApple.authorize({
      clientId: APPLE_BUNDLE_ID,
      redirectURI: "https://www.wagie.net/login",
      scopes: "email name",
      nonce: hashedNonce,
    });
    const credential = provider.credential({ idToken: response.identityToken, rawNonce });
    const result = await signInWithCredential(auth, credential);
    return result.user;
  }

  const result = await signInWithPopup(auth, provider);
  return result.user;
}
