import { NextResponse } from "next/server";
import { apiUser, ApiError, apiRateLimit } from "@/lib/api-user";
import { packWallet, transactionWallet, packPointOrder, readPointOrder } from "@/lib/points-server";

export const dynamic = "force-dynamic";
const ADJUSTMENT_ID = "stella-balance-1000-20261130";
function isAdmin(uid: string, claims: Record<string, unknown>) {
  return claims.admin === true || (process.env.ADMIN_UIDS || "").split(",").map(value => value.trim()).filter(Boolean).includes(uid);
}
function fail(error: unknown) {
  return NextResponse.json({ error: error instanceof ApiError ? error.message : "잔액을 조정하지 못했어. 잠시 후 다시 시도해 줘." }, { status: error instanceof ApiError ? error.status : 500, headers: { "Cache-Control": "no-store" } });
}
export async function GET(req: Request) {
  try {
    const { db, uid, claims, nickname } = await apiUser(req);
    const authorized = nickname === "Stella" && isAdmin(uid, claims);
    if (!authorized) return NextResponse.json({ authorized: false }, { headers: { "Cache-Control": "no-store" } });
    const receipt = await db.collection("pointWallets").doc(uid).collection("adjustments").doc(ADJUSTMENT_ID).get();
    return NextResponse.json({ authorized: true, applied: !!readPointOrder(uid, ADJUSTMENT_ID, receipt.data()) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return fail(error); }
}
export async function POST(req: Request) {
  try {
    const { db, uid, claims, nickname } = await apiUser(req);
    if (nickname !== "Stella" || !isAdmin(uid, claims)) throw new ApiError(403, "관리자 등록이 필요해. Vercel의 ADMIN_UIDS에 내 UID를 등록해 줘.");
    await apiRateLimit(db, uid, "points-admin-adjustment", 3);
    const receiptRef = db.collection("pointWallets").doc(uid).collection("adjustments").doc(ADJUSTMENT_ID);
    const result = await db.runTransaction(async tx => {
      const receipt = await tx.get(receiptRef);
      const prior = readPointOrder(uid, ADJUSTMENT_ID, receipt.data());
      const { state, walletRef } = await transactionWallet(db, tx, uid);
      // A retry must not restore points spent after the first adjustment.
      if (prior) return { balance: state.balance, alreadyApplied: true };
      const difference = 1000 - state.balance;
      state.balance = 1000;
      state.history.unshift({ label: "관리자 잔액 조정 · 1,000P", amount: difference, at: Date.now() });
      state.history = state.history.slice(0, 50);
      tx.set(walletRef, packWallet(uid, state));
      tx.set(receiptRef, packPointOrder(uid, ADJUSTMENT_ID, { status: "done", createdAt: Date.now(), charged: 0, design: { before: 1000 - difference, after: 1000, actorUid: uid } }));
      return { balance: state.balance, alreadyApplied: false };
    });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return fail(error); }
}
