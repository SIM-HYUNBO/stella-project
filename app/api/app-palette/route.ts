import { ApiError, apiUser } from "@/lib/api-user";
import { isAppPalette } from "@/lib/app-palette";

function failure(error: unknown) {
  return Response.json({ error: error instanceof ApiError ? error.message : "테마를 동기화하지 못했어." },
    { status: error instanceof ApiError ? error.status : 500 });
}

export async function GET(req: Request) {
  try {
    const { profile } = await apiUser(req);
    return Response.json({ palette: isAppPalette(profile.appPalette) ? profile.appPalette : "original" },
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
    await db.collection("users").doc(uid).update({ appPalette: payload.palette });
    return new Response(null, { status: 204 });
  } catch (error) {
    return failure(error);
  }
}
