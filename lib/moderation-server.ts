import type { Firestore } from "firebase-admin/firestore";
import { accountBlocked } from "./moderation";
export function administrator(uid: string, claims: Record<string, unknown>) {
  return claims.admin === true || (process.env.ADMIN_UIDS || "").split(",").map(value => value.trim()).filter(Boolean).includes(uid);
}
export async function assertAccountActive(db: Firestore, uid: string) {
  // Enable only after server-only moderation rules have been deployed.
  if (process.env.MODERATION_ENABLED !== "true") return;
  const status = await db.doc(`accountModeration/${uid}`).get();
  if (accountBlocked(status.data())) throw Object.assign(Error("이용이 제한된 계정이야. 자세한 안내는 계정 상태 화면에서 확인해 줘."), { status: 403 });
}
