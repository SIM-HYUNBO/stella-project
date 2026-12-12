import { apiUser, apiRateLimit, ApiError } from "@/lib/api-user";
import { requireAIMembership } from "@/lib/membership-server";
import { hasAIConsent } from "@/lib/ai-consent";
export async function aiGuard(req: Request) {
  if (!hasAIConsent(req, "conversation")) return Response.json({ error: "AI 데이터 공유에 먼저 동의해 주세요." }, { status: 403 });
  try { const { db, uid } = await apiUser(req); await requireAIMembership(db, uid); await apiRateLimit(db, uid, "ai", 20); return null; }
  catch (e) { return Response.json({ error: e instanceof ApiError ? e.message : "서버에 연결하지 못했어." }, { status: e instanceof ApiError ? e.status : 500 }); }
}
