import { NextResponse } from "next/server";
import { apiUser, apiRateLimit, ApiError } from "@/lib/api-user";
import { packWallet, transactionWallet, packPointOrder, readPointOrder } from "@/lib/points-server";
import { POINT_ITEMS, AI_PROFILE_PRICE, CosmeticKind } from "@/lib/point-shop";
import { normalizeProfileArt, profileArtUri } from "@/lib/ai-profile-art";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
function fail(e: unknown) { return NextResponse.json({ error: e instanceof ApiError ? e.message : "P 처리를 완료하지 못했어. 다시 시도해 줘." }, { status: e instanceof ApiError ? e.status : 500 }); }
export async function GET(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    const pending = await db.collection("pointWallets").doc(uid).collection("orders").where("status", "==", "pending").limit(30).get();
    for (const old of pending.docs.filter(doc => Date.now() - doc.data().createdAt > 75000)) {
      await db.runTransaction(async tx => {
        const receipt = await tx.get(old.ref);
        const receiptData = readPointOrder(uid, old.id, receipt.data());
        if (receiptData?.status !== "pending") return;
        const { state, walletRef } = await transactionWallet(db, tx, uid);
        state.balance += AI_PROFILE_PRICE; state.history.unshift({ label: "중단된 AI 생성 환불", amount: AI_PROFILE_PRICE, at: Date.now() });
        tx.set(walletRef, packWallet(uid, state)); tx.set(old.ref, packPointOrder(uid, old.id, { ...receiptData, status: "failed" }));
      });
    }
    const wallet = await db.runTransaction(async tx => { const { state, walletRef } = await transactionWallet(db, tx, uid); tx.set(walletRef, packWallet(uid, state)); return state; });
    const completed = await db.collection("pointWallets").doc(uid).collection("orders").where("status", "==", "done").limit(30).get();
    const generated = completed.docs.sort((a, b) => (b.data().createdAt || 0) - (a.data().createdAt || 0)).map(doc => ({ requestId: doc.id, image: profileArtUri(readPointOrder(uid, doc.id, doc.data())?.design) }));
    return NextResponse.json({ ...wallet, generated }, { headers: { "Cache-Control": "no-store" } });
  } catch(e) { return fail(e); }
}
export async function POST(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    const body = await req.json();
    if (!["buy", "equip", "generate", "apply-ai"].includes(body?.action)) throw new ApiError(400, "요청을 확인해 줘.");
    await apiRateLimit(db, uid, "point-shop", 20);
    if (body.action === "generate") {
      if (typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 300) throw new ApiError(400, "원하는 분위기를 300자 안으로 적어 줘.");
      if (!process.env.GROQ_API_KEY) throw new ApiError(503, "AI 프로필 생성 연결을 준비 중이야. P는 차감되지 않았어.");
      if (typeof body.requestId !== "string" || !/^[a-zA-Z0-9-]{16,64}$/.test(body.requestId)) throw new ApiError(400, "생성 요청을 다시 보내 줘.");
      const order = db.collection("pointWallets").doc(uid).collection("orders").doc(body.requestId);
      const existing = await db.runTransaction(async tx => {
        const receipt = await tx.get(order);
        if (receipt.exists) {
          const saved = readPointOrder(uid, body.requestId, receipt.data())!;
          if (saved.status === "pending" && Date.now() - saved.createdAt > 75000) {
            const { state, walletRef } = await transactionWallet(db, tx, uid);
            state.balance += AI_PROFILE_PRICE; state.history.unshift({ label: "중단된 AI 생성 환불", amount: AI_PROFILE_PRICE, at: Date.now() });
            tx.set(walletRef, packWallet(uid, state)); tx.set(order, packPointOrder(uid, body.requestId, { ...saved, status: "failed" }));
            return { ...saved, status: "failed" as const };
          }
          return saved;
        }
        const { state, walletRef } = await transactionWallet(db, tx, uid);
        if (state.balance < AI_PROFILE_PRICE) throw new ApiError(400, "P가 부족해. AI 프로필은 20P가 필요해.");
        state.balance -= AI_PROFILE_PRICE; state.history.unshift({ label: "AI 일러스트 프로필", amount: -AI_PROFILE_PRICE, at: Date.now() });
        tx.set(walletRef, packWallet(uid, state)); tx.set(order, packPointOrder(uid, body.requestId, { status: "pending", charged: AI_PROFILE_PRICE, createdAt: Date.now() }));
        return null;
      });
      if (existing?.status === "done") return NextResponse.json({ requestId: body.requestId, image: profileArtUri(existing.design) });
      if (existing) throw new ApiError(existing.status === "failed" ? 410 : 409, existing.status === "failed" ? "실패한 요청은 환불됐어. 새로 생성해 줘." : "이미 만들고 있어. 잠시 후 다시 확인해 줘.");
      try {
        const response = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, signal: AbortSignal.timeout(25000), body: JSON.stringify({ model: process.env.GROQ_CHAT_MODEL || "qwen/qwen3.8-27b", stream: false, response_format: { type: "json_object" }, max_completion_tokens: 400, messages: [{ role: "system", content: 'Design a cute animal profile illustration matching the user mood. Reply JSON only: {"animal":"duck|cat|rabbit|bear","color":"#rrggbb","accent":"#rrggbb","background":"#rrggbb","accessory":"crown|glasses|none"}. Use soft harmonious colors. No SVG or text.' }, { role: "user", content: body.prompt }] }) });
        if (!response.ok) throw Error("provider");
        const data = await response.json(), raw = JSON.parse(data.choices?.[0]?.message?.content || "null");
        if (!raw || !["duck", "cat", "rabbit", "bear"].includes(raw.animal)) throw Error("design");
        const design = normalizeProfileArt(raw);
        await db.runTransaction(async tx => {
          const receipt = await tx.get(order);
          const saved = readPointOrder(uid, body.requestId, receipt.data());
          if (saved?.status !== "pending") throw Error("request expired");
          tx.set(order, packPointOrder(uid, body.requestId, { ...saved, status: "done", design }));
        });
        return NextResponse.json({ requestId: body.requestId, image: profileArtUri(design) });
      } catch {
        await db.runTransaction(async tx => {
          const receipt = await tx.get(order); const saved = readPointOrder(uid, body.requestId, receipt.data()); if (saved?.status !== "pending") return;
          const { state, walletRef } = await transactionWallet(db, tx, uid);
          state.balance += AI_PROFILE_PRICE; state.history.unshift({ label: "AI 생성 실패 환불", amount: AI_PROFILE_PRICE, at: Date.now() });
          tx.set(walletRef, packWallet(uid, state)); tx.set(order, packPointOrder(uid, body.requestId, { ...saved, status: "failed" }));
        });
        throw new ApiError(502, "AI가 프로필을 만들지 못했어. 사용한 20P는 돌려줬어.");
      }
    }
    const state = await db.runTransaction(async tx => {
      const generated = body.action === "apply-ai" && typeof body.requestId === "string" && /^[a-zA-Z0-9-]{16,64}$/.test(body.requestId) ? await tx.get(db.collection("pointWallets").doc(uid).collection("orders").doc(body.requestId)) : null;
      const { state, walletRef } = await transactionWallet(db, tx, uid);
      if (body.action === "apply-ai") {
        const saved = readPointOrder(uid, body.requestId, generated?.data());
        if (saved?.status !== "done") throw new ApiError(400, "완성된 프로필을 먼저 골라 줘.");
        tx.update(db.collection("users").doc(uid), { profileImage: profileArtUri(saved.design), avatarEnabled: false });
      } else if (body.itemId === "none" && body.action === "equip") {
        if (!["frame", "bubble", "nickname", "duck", "background"].includes(body.kind)) throw new ApiError(400, "꾸미기 종류를 확인해 줘.");
        delete state.equipped[body.kind as CosmeticKind];
      } else {
        const item = POINT_ITEMS.find(i => i.id === body.itemId);
        if (!item) throw new ApiError(400, "존재하지 않는 상품이야.");
        if (body.action === "buy" && !state.owned.includes(item.id)) {
          if (state.balance < item.price) throw new ApiError(400, "P가 부족해.");
          state.balance -= item.price; state.owned.push(item.id); state.history.unshift({ label: item.name, amount: -item.price, at: Date.now() });
        }
        if (!state.owned.includes(item.id)) throw new ApiError(403, "먼저 구매해 줘.");
        state.equipped[item.kind] = item.id;
      }
      state.history = state.history.slice(0, 50);
      tx.set(walletRef, packWallet(uid, state));
      tx.update(db.collection("users").doc(uid), { cosmetics: state.equipped });
      return state;
    });
    return NextResponse.json(state);
  } catch(e) { return fail(e); }
}
