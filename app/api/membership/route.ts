import { NextResponse } from "next/server";
import { apiUser, ApiError } from "@/lib/api-user";
import { getMembership } from "@/lib/membership-server";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    return NextResponse.json(await getMembership(db, uid), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (!(error instanceof ApiError)) {
      const code = error && typeof error === "object" && "code" in error ? error.code : "unknown";
      // Preserve diagnostic details on the server, without returning internals to clients.
      const detail = error && typeof error === "object" && "details" in error ? String(error.details) : error instanceof Error ? error.message : "unknown";
      const safeDetail = detail.replace(/(?:gsk_|sk-|AIza)[a-zA-Z0-9_-]+/g, "[redacted]").replace(/Bearer\s+\S+/gi, "[redacted]").slice(0, 600);
      console.error("Membership lookup failed", { code, details: safeDetail });
      if (Number(code) === 8) return NextResponse.json({ error: "Firestore가 이용 한도 또는 리소스 제한 오류를 반환해서 멤버십을 확인하지 못했어. 멤버십이 사라진 것은 아니야. 현재 오류만으로는 어떤 한도인지 확인할 수 없어. 잠시 후 다시 시도해 줘.", code: "FIRESTORE_QUOTA", retryable: false, retryAfterSeconds: 300 }, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "300" } });
      if ([4, 10, 13, 14].includes(Number(code))) return NextResponse.json({ error: "멤버십 서버 연결이 잠시 불안정해. 잠시 후 다시 시도해 줘." }, { status: 503, headers: { "Cache-Control": "no-store" } });
      if (Number(code) === 7) return NextResponse.json({ error: "멤버십 서버 권한 설정을 확인해야 해. 계정의 멤버십이 없어서 생긴 오류는 아니야." }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ error: error instanceof ApiError ? error.message : "멤버십을 확인하지 못했어. 다시 시도해 줘." }, { status: error instanceof ApiError ? error.status : 500, headers: { "Cache-Control": "no-store" } });
  }
}
