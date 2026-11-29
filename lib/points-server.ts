import { createHmac, timingSafeEqual } from "node:crypto";
import type { Firestore, Transaction } from "firebase-admin/firestore";
import { ApiError } from "@/lib/api-user";
import { resolveMembership } from "@/lib/membership";
import { settlePoints, PointWallet } from "@/lib/point-shop";

function secret() {
  const key = process.env.POINTS_SIGNING_SECRET || process.env.FIREBASE_PRIVATE_KEY || process.env.FCM_SERVICE_ACCOUNT_KEY;
  if (!key) throw new ApiError(503, "P 지갑 서버를 준비하지 못했어.");
  return key;
}
function signature(uid: string, state: string) { return createHmac("sha256", secret()).update(`wagie-points-v1:${uid}:${state}`).digest("hex"); }
export function packWallet(uid: string, wallet: PointWallet) { const state = JSON.stringify(wallet); return { state, signature: signature(uid, state) }; }
export type PointGift = { toUid: string; amount: number; createdAt: number };
export function packPointGift(uid: string, id: string, gift: PointGift) {
  const state = JSON.stringify(gift);
  return { state, signature: signature(`${uid}:gift:${id}`, state) };
}
export function readPointGift(uid: string, id: string, value: FirebaseFirestore.DocumentData | undefined): PointGift | null {
  return unpack(`${uid}:gift:${id}`, value) as unknown as PointGift | null;
}
type PointOrder = { status: "pending" | "done" | "failed"; createdAt: number; charged: number; design?: unknown; image?: string; model?: string; expiresAt?: number };
export function packPointOrder(uid: string, id: string, order: PointOrder) {
  const state = JSON.stringify(order);
  return { state, signature: signature(`${uid}:order:${id}`, state), status: order.status, createdAt: order.createdAt };
}
export function readPointOrder(uid: string, id: string, value: FirebaseFirestore.DocumentData | undefined): PointOrder | null {
  if (!value) return null;
  return unpack(`${uid}:order:${id}`, value) as unknown as PointOrder;
}
function unpack(uid: string, value: FirebaseFirestore.DocumentData | undefined): PointWallet | null {
  if (!value) return null;
  if (typeof value.state !== "string" || typeof value.signature !== "string") throw new ApiError(409, "P 지갑 확인이 필요해. 관리자에게 알려 줘.");
  const expected = Buffer.from(signature(uid, value.state)), actual = Buffer.from(value.signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) throw new ApiError(409, "P 지갑 확인이 필요해. 관리자에게 알려 줘.");
  return JSON.parse(value.state) as PointWallet;
}
export async function transactionWallet(db: Firestore, tx: Transaction, uid: string) {
  const walletRef = db.collection("pointWallets").doc(uid);
  const [wallet, membership] = await Promise.all([tx.get(walletRef), tx.get(db.collection("memberships").doc(uid))]);
  const plan = resolveMembership(membership.data(), undefined, Date.now());
  const state = settlePoints(unpack(uid, wallet.data()), plan.plan, plan.source === "membership", Date.now());
  return { walletRef, state };
}
