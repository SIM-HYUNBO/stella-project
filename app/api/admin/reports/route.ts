import { NextResponse } from "next/server";
import { deleteUnreadAccountMessages } from "@/lib/account-message-cleanup";
import { apiUser, ApiError } from "@/lib/api-user";
import { administrator } from "@/lib/moderation-server";
import { MODERATION_ACTIONS, suspensionUntil, type ModerationAction } from "@/lib/moderation";
export async function GET(req: Request) {
  try {
    if (process.env.MODERATION_ENABLED !== "true") throw new ApiError(503, "신고 관리 보안 규칙과 관리자 권한 설정이 필요해.");
    const { db, uid, claims } = await apiUser(req);
    if (!administrator(uid, claims)) throw new ApiError(403, "관리자만 신고를 볼 수 있어.");
    const status = new URL(req.url).searchParams.get("status") === "resolved" ? "resolved" : "pending";
    const result = await db.collection("moderationReports").where("status", "==", status).limit(100).get();
    return NextResponse.json({ reports: result.docs.map(d => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toMillis?.() || 0 })) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "신고 목록을 불러오지 못했어." }, { status: e instanceof ApiError ? e.status : 503 }); }
}
export async function POST(req: Request) {
  try {
    if (process.env.MODERATION_ENABLED !== "true") throw new ApiError(503, "신고 관리 보안 규칙과 관리자 권한 설정이 필요해.");
    const { db, uid, claims, admin } = await apiUser(req);
    if (!administrator(uid, claims)) throw new ApiError(403, "관리자만 신고를 처리할 수 있어.");
    const body = await req.json().catch(() => null);
    if (typeof body?.reportId !== "string" || !/^[a-zA-Z0-9_-]{1,500}$/.test(body.reportId) || !Object.hasOwn(MODERATION_ACTIONS, body.action)) throw new ApiError(400, "처리할 신고와 조치를 확인해 줘.");
    const action = body.action as ModerationAction;
    if (action === "terminate" && body.confirm !== "강제 탈퇴") throw new ApiError(400, "강제 탈퇴 확인 문구를 입력해 줘.");
    const reportRef = db.collection("moderationReports").doc(body.reportId);
    const now = Date.now(), until = suspensionUntil(action, now);
    const result = await db.runTransaction(async tx => {
      const report = (await tx.get(reportRef)).data();
      if (!report) throw new ApiError(404, "신고를 찾지 못했어.");
      if (report.status !== "pending" && !(report.status === "resolved" && report.action === "terminate" && report.cleanupPending === true && action === "terminate")) throw new ApiError(409, "이미 처리된 신고야.");
      if (report.targetUid === uid) throw new ApiError(403, "자신에게 제재할 수 없어.");
      const target = await admin.auth().getUser(report.targetUid).catch((e: { code?: string }) => { if (e.code === "auth/user-not-found") return null; throw e; });
      if (target && administrator(target.uid, target.customClaims || {})) throw new ApiError(403, "관리자 계정에는 이 조치를 적용할 수 없어.");
      const statusRef = db.collection("accountModeration").doc(report.targetUid);
      const current = (await tx.get(statusRef)).data();
      const stamp = admin.firestore.Timestamp.fromMillis(now);
      if (action !== "dismiss") {
        tx.set(statusRef, { terminated: current?.terminated === true || action === "terminate", suspendedUntil: until ? admin.firestore.Timestamp.fromMillis(Math.max(until, current?.suspendedUntil?.toMillis?.() || 0)) : current?.suspendedUntil || null, warning: action === "warn" ? "신고된 이용 행위에 대해 관리자 경고가 전달됐어요. 다른 이용자를 존중해 주세요." : current?.warning || "", updatedAt: stamp }, { merge: true });
        tx.set(db.collection("notifications").doc(report.targetName).collection("items").doc(`moderation-${body.reportId}-${now}`), { title: "와기 이용 안내", message: action === "warn" ? "관리자가 이용 행위에 대한 경고를 보냈어요." : MODERATION_ACTIONS[action], url: "/tools", read: false, createdAt: stamp });
      }
      // Permanent restriction takes effect atomically before external Auth cleanup.
      tx.update(reportRef, { status: "resolved", action, processedBy: uid, processedAt: stamp, ...(action === "terminate" ? { cleanupPending: true } : {}) });
      tx.set(db.collection("moderationActions").doc(), { reportId: body.reportId, targetUid: report.targetUid, action, processedBy: uid, processedAt: stamp });
      return { targetUid: report.targetUid };
    });
    if (action === "terminate") {
      try {
        const targetProfile = await db.collection("users").doc(result.targetUid).get();
        if (targetProfile.data()?.nickname) await deleteUnreadAccountMessages(db, result.targetUid, targetProfile.data()!.nickname);
        await admin.auth().deleteUser(result.targetUid).catch((e: { code?: string }) => { if (e.code !== "auth/user-not-found") throw e; });
        await db.batch()
          .delete(db.doc(`users/${result.targetUid}`))
          .delete(db.doc(`userActivity/${result.targetUid}`))
          .commit();
        await reportRef.update({ cleanupPending: false });
      } catch { return NextResponse.json({ ok: true, warning: "영구 이용 제한은 적용됐지만 계정 삭제 마무리가 필요해. 서버에서 확인해 줘." }); }
    }
    return NextResponse.json({ ok: true });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "신고를 처리하지 못했어." }, { status: e instanceof ApiError ? e.status : 503 }); }
}
