import { NextResponse } from "next/server";
import getAdmin from "@/lib/firebaseAdmin";
import { googleClientId, verifiedGoogleIdentity } from "@/lib/google-login-server";
import { assertAccountActive } from "@/lib/moderation-server";

export const dynamic = "force-dynamic";
const response = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
export async function GET() {
  try { return response({ clientId: await googleClientId() }); }
  catch { return response({ error: "구글 로그인 연결을 준비하지 못했어요. 잠시 후 다시 시도해 주세요." }, 503); }
}
export async function POST(req: Request) {
  try {
    if (process.env.GOOGLE_SIGN_IN_ENABLED === "false") return response({ error: "구글 로그인이 꺼져 있어요." }, 503);
    if (req.headers.get("origin") !== new URL(req.url).origin) return response({ error: "잘못된 로그인 요청이에요." }, 403);
    const body = await req.json();
    if (typeof body?.accessToken !== "string" || body.accessToken.length > 4096) return response({ error: "구글 인증을 다시 진행해 주세요." }, 400);
    const identity = await verifiedGoogleIdentity(body.accessToken);
    const admin = getAdmin();
    if (!admin) return response({ error: "로그인 서버 연결을 확인해 주세요." }, 503);
    const find = async (lookup: () => ReturnType<ReturnType<typeof admin.auth>["getUser"]>) => lookup().catch((error: { code?: string }) => {
      if (error.code === "auth/user-not-found") return null;
      throw error;
    });
    let user = await find(() => admin.auth().getUserByProviderUid("google.com", identity.sub));
    if (!user) {
      user = await find(() => admin.auth().getUserByEmail(identity.email));
      if (user) {
        // Never sign a Google credential into an existing, unlinked account:
        // Firebase may replace its unverified password credential.
        if (user.disabled) return response({ error: "이용이 제한된 계정이에요." }, 403);
        if (user.providerData.some(provider => provider.providerId === "password")) return response({ needsPassword: true, email: identity.email });
        return response({ error: "같은 이메일의 기존 계정이 있어요. 기존 로그인 방법으로 먼저 로그인해 주세요." }, 409);
      }
      try { user = await admin.auth().createUser({ email: identity.email, emailVerified: true }); }
      catch (error) {
        // An account appeared during the lookup. Fail closed; do not replace it.
        if ((error as { code?: string }).code === "auth/email-already-exists") return response({ error: "계정 상태가 변경됐어요. 다시 로그인해 주세요." }, 409);
        throw error;
      }
    }
    if (user.disabled) return response({ error: "이용이 제한된 계정이에요." }, 403);
    if (user.multiFactor?.enrolledFactors.length) return response({ error: "추가 인증을 설정한 계정은 기존 로그인 방법으로 로그인해 주세요." }, 403);
    await assertAccountActive(admin.firestore(), user.uid);
    return response({ token: await admin.auth().createCustomToken(user.uid) });
  } catch (error) {
    const status = (error as { status?: number })?.status === 403 ? 403 : 401;
    return response({ error: status === 403 ? "이용이 제한된 계정이에요." : "구글 인증을 확인하지 못했어요. 다시 시도해 주세요." }, status);
  }
}
