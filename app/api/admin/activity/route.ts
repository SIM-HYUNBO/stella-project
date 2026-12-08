import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { apiUser, ApiError } from "@/lib/api-user";
import { administrator } from "@/lib/moderation-server";
import { ACTIVITY_PERIODS, ACTIVITY_RECENT_MS, ACTIVITY_SAMPLE_LIMIT, activityDashboardScreens, recentScreenEvents, SCREEN_LABELS, type ActivityDashboard, type ActivityEvent, type ActivityUser } from "@/lib/admin-activity";
import type { Query } from "firebase-admin/firestore";

export const dynamic = "force-dynamic";
const CHAT_DETAILS_LIMIT = 50;
const AI_SCAN_LIMIT = 500;

function missingIndex(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && Number(error.code) === 9;
}

async function latestChat(query: Query) {
  try {
    return await query.orderBy("createdAt", "desc").limit(CHAT_DETAILS_LIMIT).select("createdAt").get();
  } catch (error) {
    if (!missingIndex(error)) throw error;
    const count = (await query.count().get()).data().count;
    return query.orderBy("createdAt").offset(Math.max(0, count - CHAT_DETAILS_LIMIT))
      .limit(CHAT_DETAILS_LIMIT).select("createdAt").get();
  }
}

async function countQuestions(query: Query) {
  try {
    return (await query.where("role", "==", "user").count().get()).data().count;
  } catch (error) {
    if (!missingIndex(error)) throw error;
    const messages = await query.select("role").limit(AI_SCAN_LIMIT + 1).get();
    if (messages.size > AI_SCAN_LIMIT) return null;
    return messages.docs.filter(message => message.data().role === "user").length;
  }
}

export async function GET(req: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const { db, uid, claims } = await apiUser(req);
    if (!administrator(uid, claims)) throw new ApiError(403, "관리자만 사용자 활동을 볼 수 있어.");

    const now = Date.now();
    const params = new URL(req.url).searchParams;
    const period = params.get("hours") ?? "24";
    if (!Object.hasOwn(ACTIVITY_PERIODS, period)) throw new ApiError(400, "조회 기간을 확인해 줘.");
    const hours = ACTIVITY_PERIODS[period as keyof typeof ACTIVITY_PERIODS];
    const since = Timestamp.fromMillis(now - hours * 60 * 60_000);
    const selected = params.get("user");
    const activity = db.collection("userActivity");
    const messagesBy = (userId: string) => db.collectionGroup("messages").where("fromUid", "==", userId)
      .where("createdAt", ">=", since);
    const aiMessagesBy = (userId: string, collection: "robotChats" | "studyChats") =>
      db.collection(collection).doc(userId).collection("messages")
        .where("createdAt", ">=", since);
    if (selected !== null) {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(selected)) throw new ApiError(400, "사용자 번호를 확인해 줘.");
      const visit = await activity.doc(selected).get();
      const lastVisitAt = visit.data()?.lastVisitAt?.toMillis?.() ?? 0;
      if (lastVisitAt < since.toMillis()) throw new ApiError(404, "최근 접속 기록을 찾지 못했어.");

      const chat = latestChat(messagesBy(selected));
      const ai = (collection: "robotChats" | "studyChats") =>
        aiMessagesBy(selected, collection).orderBy("createdAt", "desc").limit(100).select("createdAt", "role").get();
      const [chats, robot, study] = await Promise.allSettled([chat, ai("robotChats"), ai("studyChats")]);

      const events: ActivityEvent[] = recentScreenEvents(visit.data()?.screens, now).filter(event => event.at >= since.toMillis()).map(({ screen, at }) => ({
        at, kind: "screen", label: `${SCREEN_LABELS[screen]} 열기`,
      }));
      for (const [result, kind, label] of [
        [chats, "chat", "채팅 메시지 전송"],
        [robot, "ai", "와기 AI 질문"],
        [study, "study", "학습용 AI 질문"],
      ] as const) {
        if (result.status !== "fulfilled") continue;
        for (const item of result.value.docs) {
          const data = item.data();
          if (kind !== "chat" && data.role !== "user") continue;
          const at = data.createdAt?.toMillis?.();
          if (Number.isFinite(at)) events.push({ at, kind, label });
        }
      }
      events.sort((a, b) => b.at - a.at);
      const unavailable = [
        chats.status === "rejected" && "채팅",
        robot.status === "rejected" && "와기 AI",
        study.status === "rejected" && "학습용 AI",
      ].filter(Boolean);
      return NextResponse.json({ events, unavailable }, { headers });
    }

    const inPeriod = activity.where("lastVisitAt", ">=", since);
    const counts = Promise.allSettled([
      inPeriod.count().get(),
      activity.where("lastVisitAt", ">=", Timestamp.fromMillis(now - ACTIVITY_RECENT_MS)).count().get(),
    ]);
    const visits = await inPeriod.orderBy("lastVisitAt", "desc").limit(ACTIVITY_SAMPLE_LIMIT).get();
    const profiles = visits.empty ? [] : await db.getAll(...visits.docs.map(visit => db.collection("users").doc(visit.id)));
    const nicknames = new Map(profiles.map(profile => [profile.id, profile.data()?.nickname]));
    const rows = visits.docs.flatMap(visit => {
      const nickname = nicknames.get(visit.id);
      if (typeof nickname !== "string" || !nickname) return [];
      const data = visit.data();
      const events = recentScreenEvents(data.screens, now).filter(event => event.at >= since.toMillis());
      return [{ id: visit.id, nickname, lastVisitAt: data.lastVisitAt.toMillis(), events }];
    });
    const countOf = (result: PromiseSettledResult<{ data(): { count: number } }>) =>
      result.status === "fulfilled" ? result.value.data().count : null;
    const users: ActivityUser[] = [];
    for (let index = 0; index < rows.length; index += 8) {
      const group = await Promise.all(rows.slice(index, index + 8).map(async ({ id, nickname, lastVisitAt, events }) => {
        const [chat, robot, study] = await Promise.allSettled([
          messagesBy(id).count().get(),
          countQuestions(aiMessagesBy(id, "robotChats")),
          countQuestions(aiMessagesBy(id, "studyChats")),
        ]);
        return { id, nickname, lastVisitAt, screenCount: events.length, lastScreen: events.at(-1)?.screen ?? null,
          chatCount: countOf(chat), aiCount: robot.status === "fulfilled" ? robot.value : null,
          studyCount: study.status === "fulfilled" ? study.value : null };
      }));
      users.push(...group);
    }
    const [visitors, recentVisitors] = await counts;
    const dashboard: ActivityDashboard = {
      asOf: now, totals: { visitors: countOf(visitors), recentVisitors: countOf(recentVisitors) },
      users, ...activityDashboardScreens(rows, now, hours),
    };
    return NextResponse.json(dashboard, { headers });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof ApiError ? error.message : "사용자 활동을 불러오지 못했어." },
      { status: error instanceof ApiError ? error.status : 503, headers },
    );
  }
}
