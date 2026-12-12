import { createHash } from "node:crypto";
import { ApiError, apiRateLimit, apiUser } from "@/lib/api-user";
import { parseTable } from "@/lib/study-practice";

function failure(error: unknown) {
  return Response.json({ error: error instanceof ApiError ? error.message : "오답 노트를 불러오거나 저장하지 못했어." }, { status: error instanceof ApiError ? error.status : 500 });
}

export async function GET(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    const result = await db.collection("studyChats").doc(uid).collection("mistakes").orderBy("updatedAt", "desc").limit(60).get();
    return Response.json({ notes: result.docs.map(doc => {
      const { tableJson, ...data } = doc.data();
      return { ...data, id: doc.id, table: typeof tableJson === "string" ? JSON.parse(tableJson) : null };
    }) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return failure(error); }
}

export async function POST(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    await apiRateLimit(db, uid, "study-mistakes", 20);
    const body = await req.json().catch(() => null);
    const items = body?.items;
    if (!Array.isArray(items) || !items.length || items.length > 3) throw new ApiError(400, "채점 결과를 확인해 줘.");
    const notes = items.map(item => {
      if (!item || typeof item.question !== "string" || !item.question.trim() || item.question.length > 1500
        || typeof item.feedback !== "string" || !["correct", "incorrect"].includes(item.result)) throw new ApiError(400, "문제와 채점 결과를 확인해 줘.");
      const question = item.question.trim();
      const table = parseTable(item.table);
      if (item.table != null && !table) throw new ApiError(400, "문제의 표를 확인해 줘.");
      const id = createHash("sha256").update(JSON.stringify({ question, table })).digest("hex");
      return { id, result: item.result, question, tableJson: table ? JSON.stringify(table) : null, feedback: item.feedback.trim().slice(0, 3500),
        answer: typeof item.answer === "string" ? item.answer.slice(0, 1000) : "",
        topic: typeof item.topic === "string" ? item.topic.slice(0, 100) : "" };
    });
    const collection = db.collection("studyChats").doc(uid).collection("mistakes");
    await db.runTransaction(async transaction => {
      const refs = notes.map(note => collection.doc(note.id));
      const previous = await Promise.all(refs.map(ref => transaction.get(ref)));
      notes.forEach(({ id, result, ...note }, index) => {
        if (result === "incorrect") transaction.set(refs[index], { ...note, resolved: false, updatedAt: Date.now() });
        else if (previous[index].exists) transaction.update(refs[index], { resolved: true, updatedAt: Date.now() });
      });
    });
    return new Response(null, { status: 204 });
  } catch (error) { return failure(error); }
}
