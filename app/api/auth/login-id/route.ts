import { NextResponse } from "next/server";
import { apiRateLimit, apiUser, ApiError } from "@/lib/api-user";
import { aliasBelongsToAnother, loginAlias, privateAccount } from "@/lib/login-id-server";
import { LOGIN_ID_RULE, normalizeLoginId } from "@/lib/login-id";

const headers = { "Cache-Control": "private, no-store" };

function failed(error: unknown) {
  return NextResponse.json({ error: error instanceof ApiError ? error.message : "아이디 정보를 처리하지 못했어요." },
    { status: error instanceof ApiError ? error.status : 503, headers });
}

export async function GET(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    const existing = await privateAccount(db, uid).get();
    return NextResponse.json({
      loginId: existing.data()?.loginId ?? null,
      totpEnabled: process.env.LOGIN_TOTP_ENABLED === "true",
    }, { headers });
  } catch (error) { return failed(error); }
}

export async function POST(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    const body = await req.json().catch(() => null);
    const id = normalizeLoginId(body?.loginId);
    if (!id) throw new ApiError(400, LOGIN_ID_RULE);
    await apiRateLimit(db, uid, "setLoginId", 5);
    const privateRef = privateAccount(db, uid);
    const aliasRef = loginAlias(db, id);
    await db.runTransaction(async transaction => {
      const [profile, previous, alias] = await transaction.getAll(db.collection("users").doc(uid), privateRef, aliasRef);
      if (!profile.exists) throw new ApiError(403, "계정 정보를 확인해 주세요.");
      const used = previous.data()?.loginId;
      if (used && used !== id) throw new ApiError(409, "이미 로그인 아이디가 등록돼 있어요.");
      if (aliasBelongsToAnother(alias, uid)) throw new ApiError(409, "이미 사용 중인 아이디예요.");
      transaction.set(privateRef, { loginId: id }, { merge: true });
      transaction.set(aliasRef, { uid });
    });
    return NextResponse.json({ loginId: id }, { headers });
  } catch (error) { return failed(error); }
}
