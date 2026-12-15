import { ApiError, apiUser } from "@/lib/api-user";
import { isAppPalette, isPremiumPalette } from "@/lib/app-palette";
import { resolveMembership } from "@/lib/membership";

function failure(error: unknown) {
  return Response.json({ error: error instanceof ApiError ? error.message : "테마를 동기화하지 못했어." },
    { status: error instanceof ApiError ? error.status : 500 });
}

export async function GET(req: Request) {
  try {
    const { db, uid, profile } = await apiUser(req);
    const subscription = await db.collection("memberships").doc(uid).get();
    const membership = resolveMembership(subscription.data(), undefined, Date.now());
    const premium = membership.plan === "premium" || membership.plan === "mega";
    const saved = profile.appPalette;
    const palette = isAppPalette(saved) && (!isPremiumPalette(saved) || premium) ? saved : "original";
    return Response.json({ palette, premium, expiresAt: premium ? membership.expiresAt : null },
      { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return failure(error);
  }
}

export async function PUT(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    const payload = await req.json().catch(() => null);
    if (!isAppPalette(payload?.palette)) throw new ApiError(400, "테마를 다시 골라 줘.");
    const palette = payload.palette;
    const profile = db.collection("users").doc(uid);
    if (isPremiumPalette(palette)) {
      await db.runTransaction(async transaction => {
        const subscription = await transaction.get(db.collection("memberships").doc(uid));
        const { plan } = resolveMembership(subscription.data(), undefined, Date.now());
        if (plan !== "premium" && plan !== "mega") throw new ApiError(403, "프리미엄·메가 멤버십에서 사용할 수 있어.");
        transaction.update(profile, { appPalette: palette });
      });
    } else {
      await profile.update({ appPalette: palette });
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    return failure(error);
  }
}
