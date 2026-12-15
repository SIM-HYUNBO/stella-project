import { ApiError, apiUser } from "@/lib/api-user";
import { administrator } from "@/lib/moderation-server";
import { loadModel, maxArtifactSize } from "@/lib/scratch-model.mjs";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };

async function modelRef(req: Request) {
  const { db, uid, claims } = await apiUser(req);
  if (!administrator(uid, claims)) throw new ApiError(403, "관리자만 내 모델을 사용할 수 있어.");
  return db.doc("accountPrivate/scratchAiModel");
}

function failure(error: unknown) {
  return Response.json({ error: error instanceof ApiError ? error.message : "모델을 처리하지 못했어. 잠시 후 다시 시도해 줘." },
    { headers, status: error instanceof ApiError ? error.status : 500 });
}

async function readJson(req: Request, maximum: number) {
  if (Number(req.headers.get("content-length")) > maximum || !req.body) throw new ApiError(400, "파일 또는 요청 크기를 확인해 줘.");
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximum) {
        await reader.cancel();
        throw new ApiError(413, "파일이 너무 커.");
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "올바른 JSON 파일 또는 질문을 보내 줘.");
  } finally {
    reader.releaseLock();
  }
}

export async function GET(req: Request) {
  try {
    const ref = await modelRef(req);
    const model = await ref.get();
    return Response.json({ ready: model.exists, uploadedAt: model.get("uploadedAt") ?? null }, { headers });
  } catch (error) { return failure(error); }
}

export async function PUT(req: Request) {
  try {
    const ref = await modelRef(req);
    const artifact = await readJson(req, maxArtifactSize);
    let model;
    try { model = loadModel(artifact); }
    catch { throw new ApiError(400, "학습 스크립트에서 만든 model.json 파일을 올려 줘."); }
    const uploadedAt = Date.now();
    await ref.set({ artifact: model.exportModel(), uploadedAt });
    return Response.json({ ready: true, uploadedAt }, { headers });
  } catch (error) { return failure(error); }
}

export async function POST(req: Request) {
  try {
    const ref = await modelRef(req);
    const body = await readJson(req, 2048);
    const question = typeof body?.question === "string" ? body.question.trim() : "";
    if (!question || [...question].length > 240) throw new ApiError(400, "질문을 240자 이내로 입력해 줘.");
    const artifact = (await ref.get()).get("artifact");
    if (!artifact) throw new ApiError(409, "먼저 학습한 모델을 올려 줘.");
    return Response.json({ answer: loadModel(artifact).answer(question) }, { headers });
  } catch (error) { return failure(error); }
}
