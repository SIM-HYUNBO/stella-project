"use client";

import { auth } from "@/app/firebase";
import { REVIEW_MONITOR_HEADER, type ReviewAction, type ReviewStatus } from "./review-activity";

let monitoredUid: string | null = null;
let pending = Promise.resolve();

export function updateReviewTracking(uid: string, response: Response) {
  if (auth.currentUser?.uid !== uid || !response.ok) return;
  monitoredUid = response.headers.get(REVIEW_MONITOR_HEADER) === "1" ? uid : null;
}

export function isReviewTracking(uid: string) {
  return monitoredUid === uid;
}

export function recordReviewAction(action: ReviewAction, status: ReviewStatus, durationMs?: number) {
  const user = auth.currentUser;
  if (!user || !isReviewTracking(user.uid)) return;
  pending = pending.then(async () => {
    if (auth.currentUser !== user || !isReviewTracking(user.uid)) return;
    const token = await user.getIdToken();
    if (auth.currentUser !== user) return;
    const response = await fetch("/api/activity", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ action, status, durationMs }),
      keepalive: true,
      signal: AbortSignal.timeout(8_000),
    });
    updateReviewTracking(user.uid, response);
  }).catch(() => {
    // Activity recording must not interrupt the feature being tested.
  });
}
