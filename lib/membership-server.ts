import type { Firestore } from "firebase-admin/firestore";
import { ApiError } from "@/lib/api-user";
import { CHAT_KING } from "@/lib/chat-king";
import { canUseAI, resolveMembership } from "@/lib/membership";

// Per-instance, short-lived cache. Never cache errors or accept client plan claims.
// Resolve the raw snapshots on every call so expiration still takes effect immediately.
type MembershipData = Parameters<typeof resolveMembership>[0];
type RewardData = Parameters<typeof resolveMembership>[1];
type Entry = { until: number; data: Promise<[MembershipData, RewardData]> };
const lookups = new WeakMap<Firestore, Map<string, Entry>>();
const CACHE_MS = 30_000;

export async function getMembership(db: Firestore, uid: string) {
  // Memberships are provisioned server-side or in the Firebase console, never by the upgrade page.
  let cache = lookups.get(db);
  if (!cache) { cache = new Map(); lookups.set(db, cache); }
  const now = Date.now();
  let entry = cache.get(uid);
  if (!entry || entry.until <= now) {
    // Bound memory even on a long-lived server serving many different users.
    cache.forEach((value, key) => { if (value.until <= now) cache!.delete(key); });
    if (cache.size >= 1000) cache.delete(cache.keys().next().value!);
    const data = Promise.all([
      db.collection("memberships").doc(uid).get(),
      db.collection("events").doc(CHAT_KING.id).collection("participants").doc(uid).get(),
    ]).then(([subscription, reward]): [MembershipData, RewardData] => [subscription.data(), reward.data()]);
    entry = { until: now + CACHE_MS, data };
    cache.set(uid, entry);
  }
  try {
    const [subscription, reward] = await entry.data;
    return resolveMembership(subscription, reward, Date.now());
  } catch (error) {
    if (cache.get(uid) === entry) cache.delete(uid);
    throw error;
  }
}

export async function requireAIMembership(db: Firestore, uid: string, study = false) {
  const membership = await getMembership(db, uid);
  if (!canUseAI(membership, study)) throw new ApiError(403, study
    ? "학습용 AI는 프리미엄 또는 메가 멤버십에서 이용할 수 있어."
    : "일반 AI는 라이트, 프리미엄 또는 메가 멤버십에서 이용할 수 있어.");
  return membership;
}
