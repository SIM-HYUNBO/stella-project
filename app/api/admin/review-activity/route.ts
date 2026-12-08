import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { apiUser, ApiError } from "@/lib/api-user";
import { administrator } from "@/lib/moderation-server";
import { isActivityScreen, recentScreenEvents } from "@/lib/admin-activity";
import { recentReviewActions, REVIEW_MONITOR_DOC } from "@/lib/review-activity";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

async function operator(req: Request) {
  const { db, uid, claims } = await apiUser(req);
  if (!administrator(uid, claims)) throw new ApiError(403, "관리자만 심사용 활동을 볼 수 있어.");
  return db;
}

function failure(error: unknown) {
  return NextResponse.json({ error: error instanceof ApiError ? error.message : "심사용 활동을 처리하지 못했어." },
    { headers, status: error instanceof ApiError ? error.status : 503 });
}

export async function GET(req: Request) {
  try {
    const db = await operator(req);
    const activity = db.collection("userActivity");
    const selected = (await activity.doc(REVIEW_MONITOR_DOC).get()).data();
    const now = Date.now();
    if (!selected) return NextResponse.json({ account: null, asOf: now }, { headers });
    const [profile, snapshot] = await db.getAll(db.collection("users").doc(selected.uid), activity.doc(selected.uid));
    const data = snapshot.data();
    const seen = Number.isFinite(data?.reviewSeenAt) && data!.reviewSeenAt >= selected.selectedAt ? data!.reviewSeenAt : null;
    return NextResponse.json({
      asOf: now,
      account: {
        nickname: profile.data()?.nickname ?? selected.nickname,
        exists: profile.exists,
        selectedAt: selected.selectedAt,
        lastSeenAt: seen,
        currentScreen: seen && isActivityScreen(data?.reviewScreen) ? data!.reviewScreen : null,
        screens: recentScreenEvents(data?.screens, now).filter(event => event.at >= selected.selectedAt),
        actions: recentReviewActions(data?.reviewActions, now, selected.selectedAt),
      },
    }, { headers });
  } catch (error) { return failure(error); }
}

export async function POST(req: Request) {
  try {
    const db = await operator(req);
    const payload = await req.json();
    const activity = db.collection("userActivity");
    const setting = activity.doc(REVIEW_MONITOR_DOC);
    let target: { uid: string; nickname: string } | null = null;
    if (payload?.action === "select") {
      const nickname = typeof payload.nickname === "string" ? payload.nickname.trim() : "";
      if (!nickname || nickname.length > 30 || payload.testAccount !== true) {
        throw new ApiError(400, "심사용 테스트 계정임을 확인하고 정확한 닉네임을 입력해 줘.");
      }
      const matches = await db.collection("users").where("nickname", "==", nickname).limit(2).get();
      if (matches.empty) throw new ApiError(404, "해당 닉네임의 계정을 찾지 못했어.");
      if (matches.size !== 1) throw new ApiError(409, "같은 닉네임이 여러 개야. 테스트 계정의 닉네임을 확인해 줘.");
      target = { uid: matches.docs[0].id, nickname };
    } else if (payload?.action !== "clear") {
      throw new ApiError(400, "요청을 확인해 줘.");
    }

    await db.runTransaction(async transaction => {
      const previous = (await transaction.get(setting)).data();
      if (target && previous?.uid === target.uid) return;
      if (previous?.uid) {
        const previousRef = activity.doc(previous.uid);
        const previousActivity = await transaction.get(previousRef);
        if (previousActivity.exists) transaction.update(previousRef, {
          reviewActions: FieldValue.delete(), reviewScreen: FieldValue.delete(),
          reviewSeenAt: FieldValue.delete(), reviewAuthAt: FieldValue.delete(),
        });
      }
      if (target) transaction.set(setting, { ...target, selectedAt: Date.now() });
      else transaction.delete(setting);
    });
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) { return failure(error); }
}
