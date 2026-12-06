import { NextResponse } from "next/server";
import { apiUser, apiRateLimit, ApiError } from "@/lib/api-user";
import { REPORT_REASONS } from "@/lib/moderation";
export async function POST(req: Request) {
  try {
    if (process.env.MODERATION_ENABLED !== "true") throw new ApiError(503, "신고 기능의 보안 설정을 준비하고 있어. 잠시 후 다시 시도해 줘.");
    const { db, uid, nickname, admin } = await apiUser(req);
    const body = await req.json().catch(() => null);
    if (typeof body?.targetUid !== "string" || !body.targetUid || body.targetUid.length > 128 || body.targetUid.includes("/") || body.targetUid === uid || !REPORT_REASONS.includes(body.reason)) throw new ApiError(400, "신고 대상과 사유를 확인해 줘.");
    const details = typeof body.details === "string" ? body.details.trim() : "";
    if (details.length > 1000) throw new ApiError(400, "신고 설명은 1,000자 이내로 적어 줘.");
    await apiRateLimit(db, uid, "reports", 3);
    const target = await db.collection("users").doc(body.targetUid).get();
    if (!target.exists) throw new ApiError(404, "신고할 회원을 찾지 못했어.");
    // One pending report per reporter/target pair, instead of unbounded duplicate submissions.
    const id = Buffer.from(`${uid}\0${body.targetUid}`).toString("base64url");
    const ref = db.collection("moderationReports").doc(id);
    await db.runTransaction(async tx => {
      const previous = await tx.get(ref);
      if (["pending", "processing"].includes(previous.data()?.status)) throw new ApiError(409, "이미 접수한 신고를 확인하고 있어.");
      tx.set(ref, { reporterUid: uid, reporterName: nickname, targetUid: target.id, targetName: target.data()?.nickname || "사용자", reason: body.reason, details, status: "pending", createdAt: admin.firestore.FieldValue.serverTimestamp() });
    });
    return NextResponse.json({ ok: true });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "신고를 접수하지 못했어." }, { status: e instanceof ApiError ? e.status : 503 }); }
}
