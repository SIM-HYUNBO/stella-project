import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { apiUser, ApiError } from "@/lib/api-user";
import { isActivityScreen, MAX_SCREEN_EVENTS, recentScreenEvents } from "@/lib/admin-activity";

export async function POST(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    const payload = await req.json().catch(() => null);
    const screen = isActivityScreen(payload?.screen) ? payload.screen : null;
    const ref = db.collection("userActivity").doc(uid);
    await db.runTransaction(async transaction => {
      const profile = await transaction.get(db.collection("users").doc(uid));
      if (!profile.exists) throw new ApiError(403, "내 프로필을 찾지 못했어.");
      const data = (await transaction.get(ref)).data();
      const now = Date.now();
      const previous = data?.lastVisitAt?.toMillis?.() ?? 0;
      const events = recentScreenEvents(data?.screens, now);
      const last = events[events.length - 1];
      if (screen && (!last || last.screen !== screen || now - last.at >= 60_000)) {
        events.push({ screen, at: now });
        transaction.set(ref, { lastVisitAt: FieldValue.serverTimestamp(), screens: events.slice(-MAX_SCREEN_EVENTS) }, { merge: true });
      } else if (now - previous >= 60_000) {
        transaction.set(ref, { lastVisitAt: FieldValue.serverTimestamp(), screens: events }, { merge: true });
      }
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof ApiError ? error.message : "접속을 기록하지 못했어." },
      { status: error instanceof ApiError ? error.status : 503 },
    );
  }
}
