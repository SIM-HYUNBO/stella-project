import { assertAccountActive } from "@/lib/moderation-server";
import { NextResponse } from "next/server";
import getAdmin from "@/lib/firebaseAdmin";
import { LOGIN_ID_RULE, normalizeLoginId, normalizeSignupAddress } from "@/lib/login-id";
import { aliasBelongsToAnother, loginAlias, privateAccount } from "@/lib/login-id-server";

export async function POST(req: Request) {
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ error: "회원가입 서버에 연결하지 못했어." }, { status: 503 });
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const user = token ? await admin.auth().verifyIdToken(token, true).catch(() => null) : null;
  const social = user && (["google.com", "apple.com"].includes(user.firebase?.sign_in_provider));
  if (!user || (!user.email && !social)) return NextResponse.json({ error: "다시 로그인해 줘." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const loginId = normalizeLoginId(body?.loginId);
  const address = normalizeSignupAddress(body?.address);
  if (!loginId) return NextResponse.json({ error: LOGIN_ID_RULE }, { status: 400 });
  if (address === null) return NextResponse.json({ error: "주소는 200자 이내로 입력해 주세요." }, { status: 400 });
  const nickname = typeof body?.nickname === "string" ? body.nickname.trim() : "";
  const phone = body?.phone ?? "";
  const birthdate = body?.birthdate ?? "";
  if (nickname.length < 2 || nickname.length > 30 || /[\/\x00-\x1f]/.test(nickname) ||
    typeof phone !== "string" || (phone !== "" && !/^\d{10,15}$/.test(phone)) ||
    typeof birthdate !== "string" || (birthdate !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(birthdate))) return NextResponse.json({ error: "가입 정보를 확인해 줘." }, { status: 400 });
  const db = admin.firestore();
  try { await assertAccountActive(db, user.uid); } catch { return NextResponse.json({ error: "계정 이용 상태를 확인해 줘." }, { status: 403 }); }
  const profile = db.collection("users").doc(user.uid);
  const claim = db.collection("nicknameClaims").doc(Buffer.from(nickname).toString("base64url"));
  const alias = loginAlias(db, loginId);
  const privateRef = privateAccount(db, user.uid);
  try {
    const result = await db.runTransaction(async tx => {
      if ((await tx.get(profile)).exists) return "ok";
      const [existing, reserved, login] = await Promise.all([
        tx.get(db.collection("users").where("nickname", "==", nickname).limit(1)), tx.get(claim), tx.get(alias),
      ]);
      if (aliasBelongsToAnother(login, user.uid)) return "loginId";
      if (!existing.empty || (reserved.exists && reserved.data()?.uid !== user.uid)) return "nickname";
      tx.set(claim, { uid: user.uid });
      tx.set(alias, { uid: user.uid });
      tx.set(privateRef, { loginId, ...(address && { address }) });
      tx.set(profile, { email: user.email || "", nickname, ...(phone && { phone }), ...(birthdate && { birthdate }), createdAt: admin.firestore.FieldValue.serverTimestamp() });
      return "ok";
    });
    if (result === "ok") return NextResponse.json({ ok: true });
    return NextResponse.json({ error: result === "loginId" ? "이미 사용 중인 아이디예요." : "이미 사용 중인 닉네임이야." }, { status: 409 });
  } catch { return NextResponse.json({ error: "가입 정보를 저장하지 못했어. 다시 시도해 줘." }, { status: 500 }); }
}
