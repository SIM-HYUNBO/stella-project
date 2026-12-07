import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { apiUser, ApiError } from "@/lib/api-user";
import { administrator } from "@/lib/moderation-server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const { db, uid, claims } = await apiUser(req);
    if (!administrator(uid, claims)) throw new ApiError(403, "관리자만 사용자 활동을 볼 수 있어.");

    const since = Timestamp.fromMillis(Date.now() - 24 * 60 * 60_000);
    const visits = await db.collection("userActivity")
      .where("lastVisitAt", ">=", since).orderBy("lastVisitAt", "desc").limit(20).get();
    if (visits.empty) return NextResponse.json({ users: [] }, { headers });

    const profiles = await db.getAll(...visits.docs.map(visit => db.collection("users").doc(visit.id)));
    const nicknames = new Map(profiles.map(profile => [profile.id, profile.data()?.nickname]));
    const users = await Promise.all(visits.docs.flatMap(visit => {
      const nickname = nicknames.get(visit.id);
      if (typeof nickname !== "string" || !nickname) return [];

      const chat = db.collectionGroup("messages").where("fromUid", "==", visit.id)
        .where("createdAt", ">=", since).count().get();
      const ai = db.collection("robotChats").doc(visit.id).collection("messages")
        .where("createdAt", ">=", since).select("role").get();

      return [Promise.allSettled([chat, ai]).then(([chatResult, aiResult]) => ({
        id: visit.id,
        nickname,
        lastVisitAt: visit.data().lastVisitAt.toMillis(),
        chatCount: chatResult.status === "fulfilled" ? chatResult.value.data().count : null,
        aiCount: aiResult.status === "fulfilled"
          ? aiResult.value.docs.filter(message => message.data().role === "user").length : null,
      }))];
    }));
    return NextResponse.json({ users }, { headers });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof ApiError ? error.message : "사용자 활동을 불러오지 못했어." },
      { status: error instanceof ApiError ? error.status : 503, headers },
    );
  }
}
