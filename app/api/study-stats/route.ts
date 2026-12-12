import { ApiError, apiRateLimit, apiUser } from "@/lib/api-user";

type Stats = { correct: number; graded: number; days: Record<string, number> };
const maximumDay = 86400000;

function clean(input: Partial<Stats>, now: number): Stats {
  const count = (value: unknown, max: number) => typeof value === "number" && Number.isSafeInteger(value) ? Math.max(0, Math.min(value, max)) : 0;
  const koreaTime = now + 9 * 3600000;
  const oldest = new Date(koreaTime - maximumDay * 35).toISOString().slice(0, 10);
  const today = new Date(koreaTime).toISOString().slice(0, 10);
  const days = Object.fromEntries(Object.entries(input.days || {}).filter(([date]) =>
    /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= oldest && date <= today,
  ).map(([date, value]) => [date, count(value, maximumDay)]));
  const graded = count(input.graded, 10000000);
  return { graded, correct: count(input.correct, graded), days };
}

export async function POST(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    await apiRateLimit(db, uid, "study-stats", 20);
    const payload = await req.json().catch(() => null);
    if (!payload || typeof payload.device !== "string" || !/^[a-f0-9-]{36}$/.test(payload.device)
      || !payload.stats || typeof payload.stats !== "object") {
      return Response.json({ error: "학습 기록을 확인하지 못했어." }, { status: 400 });
    }
    const devices = db.collection("studyChats").doc(uid).collection("statsDevices");
    const now = Date.now();
    const incoming = clean(payload.stats, now);
    if (incoming.graded || Object.keys(incoming.days).length) {
      const ref = devices.doc(payload.device);
      await db.runTransaction(async transaction => {
        const prior = clean((await transaction.get(ref)).data() || {}, now);
        for (const [date, time] of Object.entries(incoming.days)) prior.days[date] = Math.max(prior.days[date] || 0, time);
        prior.correct = Math.max(prior.correct, incoming.correct);
        prior.graded = Math.max(prior.graded, incoming.graded);
        transaction.set(ref, prior);
      });
    }
    if (payload.summary !== true) return new Response(null, { status: 204 });
    const result: Stats = { correct: 0, graded: 0, days: {} };
    for (const doc of (await devices.get()).docs) {
      const stats = clean(doc.data(), now);
      result.correct += stats.correct;
      result.graded += stats.graded;
      for (const [date, time] of Object.entries(stats.days)) result.days[date] = Math.min(maximumDay, (result.days[date] || 0) + time);
    }
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof ApiError ? error.message : "학습 기록을 동기화하지 못했어." },
      { status: error instanceof ApiError ? error.status : 500 });
  }
}
