import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { apiUser, ApiError } from "@/lib/api-user";

export async function POST(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    const ref = db.collection("userActivity").doc(uid);
    await db.runTransaction(async transaction => {
      const profile = await transaction.get(db.collection("users").doc(uid));
      if (!profile.exists) throw new ApiError(403, "내 프로필을 찾지 못했어.");
      const previous = (await transaction.get(ref)).data()?.lastVisitAt?.toMillis?.();
      if (previous && Date.now() - previous < 60_000) return;
      transaction.set(ref, { lastVisitAt: FieldValue.serverTimestamp() });
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof ApiError ? error.message : "접속을 기록하지 못했어." },
      { status: error instanceof ApiError ? error.status : 503 },
    );
  }
}
