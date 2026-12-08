import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { apiUser, ApiError } from "@/lib/api-user";
import { isActivityScreen, MAX_SCREEN_EVENTS, recentScreenEvents } from "@/lib/admin-activity";
import { parseReviewAction, recentReviewActions, REVIEW_MAX_ACTIONS, REVIEW_MONITOR_DOC, REVIEW_MONITOR_HEADER } from "@/lib/review-activity";

export async function POST(req: Request) {
  try {
    const { db, uid, claims } = await apiUser(req);
    const payload = await req.json().catch(() => null);
    const screen = isActivityScreen(payload?.screen) ? payload.screen : null;
    const action = parseReviewAction(payload);
    const activity = db.collection("userActivity");
    const ref = activity.doc(uid);
    const review = await db.runTransaction(async transaction => {
      const monitor = (await transaction.get(activity.doc(REVIEW_MONITOR_DOC))).data();
      const monitored = monitor?.uid === uid && Number.isFinite(monitor?.selectedAt);
      if (!monitored && (action || payload?.heartbeat === true)) return false;
      const profile = await transaction.get(db.collection("users").doc(uid));
      if (!profile.exists) throw new ApiError(403, "내 프로필을 찾지 못했어.");
      const data = (await transaction.get(ref)).data();
      const now = Date.now();
      const previous = data?.lastVisitAt?.toMillis?.() ?? 0;
      const events = recentScreenEvents(data?.screens, now);
      const last = events[events.length - 1];
      const opened = screen && payload?.heartbeat !== true &&
        (!last || last.screen !== screen || now - last.at >= 60_000 || (monitored && last.at < monitor!.selectedAt));
      if (opened) {
        events.push({ screen, at: now });
      }
      const general = opened || now - previous >= 60_000
        ? { lastVisitAt: FieldValue.serverTimestamp(), screens: events.slice(-MAX_SCREEN_EVENTS) }
        : {};
      if (!monitored) {
        if (Object.keys(general).length) transaction.set(ref, general, { merge: true });
        return false;
      }

      const reviewActions = recentReviewActions(data?.reviewActions, now, monitor!.selectedAt);
      const authAt = claims.auth_time * 1000;
      const newSignIn = Number.isFinite(authAt) && authAt >= monitor!.selectedAt &&
        authAt <= now && now - authAt < 60_000 && data?.reviewAuthAt !== authAt;
      if (newSignIn) reviewActions.push({ action: "signIn", status: "completed", at: now });
      if (payload?.foreground === true) {
        const lastForeground = reviewActions.findLast(event => event.action === "foreground");
        if (!lastForeground || now - lastForeground.at >= 5_000) {
          reviewActions.push({ action: "foreground", status: "completed", at: now });
        }
      }
      // The client cannot submit a sign-in or foreground event as a feature action.
      if (action && action.action !== "signIn" && action.action !== "foreground") {
        reviewActions.push({ ...action, at: now });
      }
      transaction.set(ref, {
        ...general, reviewSeenAt: now,
        ...(screen && { reviewScreen: screen }),
        ...(newSignIn && { reviewAuthAt: authAt }),
        reviewActions: reviewActions.slice(-REVIEW_MAX_ACTIONS),
      }, { merge: true });
      return true;
    });
    return new Response(null, { status: 204, headers: { [REVIEW_MONITOR_HEADER]: review ? "1" : "0", "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof ApiError ? error.message : "접속을 기록하지 못했어." },
      { status: error instanceof ApiError ? error.status : 503 },
    );
  }
}
