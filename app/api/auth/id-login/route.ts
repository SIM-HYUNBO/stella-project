import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import type { Firestore } from "firebase-admin/firestore";
import getAdmin from "@/lib/firebaseAdmin";
import { ApiError } from "@/lib/api-user";
import { assertAccountActive } from "@/lib/moderation-server";
import { loginAlias, privateAccount } from "@/lib/login-id-server";
import { normalizeLoginId } from "@/lib/login-id";
import { WAGIE_FIREBASE_WEB_KEY } from "@/lib/firebase-public-key";

const headers = { "Cache-Control": "private, no-store" };
const invalidLogin = "아이디 또는 비밀번호를 확인해 주세요.";
const invalidCode = "인증번호가 맞지 않거나 인증 시간이 지났어요.";

type PasswordResponse = {
  idToken?: string;
  mfaPendingCredential?: string;
  mfaInfo?: { mfaEnrollmentId?: string; totpInfo?: object }[];
  error?: { message?: string };
};

async function checkAttempts(db: Firestore, request: Request, id: string, secondFactor: boolean) {
  const candidate = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "";
  const source = isIP(candidate) ? candidate : "unknown";
  const counters = db.collection("loginIdentity").doc("_limits").collection("buckets");
  const group = secondFactor ? "totp" : "password";
  const bucket = Math.floor(Date.now() / 60_000);
  const keys = [
    { hash: createHash("sha256").update(group + ":source:" + source).digest("hex"), maximum: 25 },
    { hash: createHash("sha256").update(group + ":id:" + id).digest("hex"), maximum: secondFactor ? 6 : 10 },
  ];
  await db.runTransaction(async transaction => {
    const refs = keys.map(key => counters.doc(key.hash));
    const current = await transaction.getAll(...refs);
    const counts = current.map(snap => snap.data()?.bucket === bucket ? Number(snap.data()?.count) || 0 : 0);
    if (counts.some((count, index) => count >= keys[index].maximum)) {
      throw new ApiError(429, "요청이 많아요. 잠시 후 다시 시도해 주세요.", 60);
    }
    refs.forEach((ref, index) => transaction.set(ref, { bucket, count: counts[index] + 1 }));
  });
}

async function firebaseSignIn(path: string, body: object, secondFactor: boolean): Promise<PasswordResponse> {
  const response = await fetch(`https://identitytoolkit.googleapis.com/${path}?key=${encodeURIComponent(WAGIE_FIREBASE_WEB_KEY)}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(12_000),
  });
  const result: PasswordResponse = await response.json().catch(() => ({}));
  if (response.ok) return result;
  if (response.status === 429 || result.error?.message?.startsWith("TOO_MANY_ATTEMPTS")) {
    throw new ApiError(429, "요청이 많아요. 잠시 후 다시 시도해 주세요.", 60);
  }
  if (response.status >= 500) throw new ApiError(503, "로그인 서버 연결을 확인해 주세요.");
  throw new ApiError(401, secondFactor ? invalidCode : invalidLogin);
}

export async function POST(req: Request) {
  try {
    const admin = getAdmin();
    if (!admin) throw new ApiError(503, "로그인 서버 연결을 확인해 주세요.");
    const body = await req.json().catch(() => null);
    const id = normalizeLoginId(body?.loginId);
    const secondFactor = body?.step === "totp";
    if (!id) throw new ApiError(401, invalidLogin);
    if (secondFactor) {
      if (typeof body.challenge !== "string" || body.challenge.length < 1 || body.challenge.length > 8192 ||
        typeof body.enrollmentId !== "string" || body.enrollmentId.length < 1 || body.enrollmentId.length > 128 ||
        typeof body.code !== "string" || !/^\d{6}$/.test(body.code)) throw new ApiError(401, invalidCode);
    } else if (typeof body.password !== "string" || body.password.length < 1 || body.password.length > 4096) {
      throw new ApiError(401, invalidLogin);
    }
    const db = admin.firestore();
    await checkAttempts(db, req, id, secondFactor);
    const uid = (await loginAlias(db, id).get()).data()?.uid;
    if (typeof uid !== "string" || !uid || uid.includes("/")) throw new ApiError(401, invalidLogin);
    const owner = await admin.auth().getUser(uid).catch((error: { code?: string }) => {
      if (error.code === "auth/user-not-found") return null;
      throw error;
    });
    if (!owner?.email || owner.disabled || !owner.providerData.some(provider => provider.providerId === "password")) {
      throw new ApiError(401, invalidLogin);
    }
    const result = secondFactor
      ? await firebaseSignIn("v2/accounts/mfaSignIn:finalize", {
        mfaPendingCredential: body.challenge, mfaEnrollmentId: body.enrollmentId,
        totpVerificationInfo: { verificationCode: body.code },
      }, true)
      : await firebaseSignIn("v1/accounts:signInWithPassword", {
        email: owner.email, password: body.password, returnSecureToken: true, clientType: "CLIENT_TYPE_WEB",
      }, false);

    if (!secondFactor && typeof result.mfaPendingCredential === "string") {
      const enrollmentId = result.mfaInfo?.find(factor => factor.totpInfo && typeof factor.mfaEnrollmentId === "string")?.mfaEnrollmentId;
      if (!enrollmentId) throw new ApiError(403, "이 계정의 인증 수단은 기존 이메일 로그인에서 확인해 주세요.");
      return NextResponse.json({ challenge: result.mfaPendingCredential, enrollmentId }, { headers });
    }
    if (!secondFactor && owner.multiFactor?.enrolledFactors.length) throw new ApiError(401, invalidLogin);
    if (!result.idToken) throw new ApiError(401, secondFactor ? invalidCode : invalidLogin);
    const verified = await admin.auth().verifyIdToken(result.idToken, true);
    if (verified.uid !== uid || (secondFactor && verified.firebase?.sign_in_second_factor !== "totp")) {
      throw new ApiError(401, secondFactor ? invalidCode : invalidLogin);
    }
    const registration = await privateAccount(db, uid).get();
    if (registration.data()?.loginId !== id) throw new ApiError(401, invalidLogin);
    try { await assertAccountActive(db, uid); }
    catch { throw new ApiError(403, "이 계정은 현재 이용이 제한됐어요."); }
    return NextResponse.json({ customToken: await admin.auth().createCustomToken(uid) }, { headers });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 503;
    const retry = error instanceof ApiError && error.retryAfterSeconds;
    return NextResponse.json({ error: error instanceof ApiError ? error.message : "로그인 서버 연결을 확인해 주세요." },
      { status, headers: { ...headers, ...(retry && { "Retry-After": String(retry) }) } });
  }
}
