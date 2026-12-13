import { NextResponse } from "next/server";
import getAdmin from "@/lib/firebaseAdmin";

export const dynamic = "force-dynamic";

// RevenueCat 대시보드 > Integrations > Webhooks 에서 "Authorization Header Value"로
// 이 값을 그대로 설정해야 함. 일치하지 않으면 전부 거부.
const PLAN_RANK: Record<string, number> = { light: 1, premium: 2, mega: 3 };

export async function POST(req: Request) {
  const secret = process.env.REVENUECAT_WEBHOOK_SECRET;
  if (!secret || req.headers.get("authorization") !== secret) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const event = body?.event;
  const uid = typeof event?.app_user_id === "string" ? event.app_user_id : null;
  if (!uid) return NextResponse.json({ error: "app_user_id 없음" }, { status: 400 });

  const admin = getAdmin();
  if (!admin) return NextResponse.json({ error: "서버에 Firebase 자격 증명이 설정되지 않음" }, { status: 500 });

  const entitlementIds: string[] = Array.isArray(event.entitlement_ids) ? event.entitlement_ids : [];
  const plan = entitlementIds.reduce<string | null>(
    (best, id) => (PLAN_RANK[id] && (!best || PLAN_RANK[id] > PLAN_RANK[best]) ? id : best),
    null,
  );
  // 이 플랜과 무관한(entitlement_ids가 비었거나 매칭 안 되는) 이벤트는 멤버십 변경 없이 그냥 수신만 함.
  if (!plan) return NextResponse.json({ ok: true, skipped: true });

  const expiresAtMs = typeof event.expiration_at_ms === "number" ? event.expiration_at_ms : null;
  // expiresAt을 실제 만료 시각으로 기록해두면, 해지(CANCELLATION) 후에도 만료일까지는
  // resolveMembership()의 active 판정이 그대로 통과하고 지나면 자동으로 free 처리됨.
  await admin.firestore().collection("memberships").doc(uid).set(
    { plan, expiresAt: expiresAtMs ?? admin.firestore.FieldValue.delete() },
    { merge: true },
  );

  return NextResponse.json({ ok: true });
}
