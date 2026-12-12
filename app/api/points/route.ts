import { NextResponse } from "next/server";
import { apiUser, apiRateLimit, ApiError } from "@/lib/api-user";
import { hasAIConsent } from "@/lib/ai-consent";
import { packWallet, transactionWallet, packPointOrder, readPointOrder, packPointGift, readPointGift } from "@/lib/points-server";
import { WALLET_COLORS } from "@/lib/wallet-colors";
import { POINT_ITEMS, AI_PROFILE_PRICE, CosmeticKind } from "@/lib/point-shop";
import { storedProfileImage } from "@/lib/ai-profile-art";
import { generateProfileImage, ProfileImageError, PROFILE_IMAGE_PENDING_MS } from "@/lib/profile-image-generation";

export const dynamic = "force-dynamic";
export const maxDuration = 180;
function fail(e: unknown) { return NextResponse.json({ error: e instanceof ApiError ? e.message : "P 처리를 완료하지 못했어. 다시 시도해 줘." }, { status: e instanceof ApiError ? e.status : 500 }); }
export async function GET(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    const pending = await db.collection("pointWallets").doc(uid).collection("orders").where("status", "==", "pending").limit(30).get();
    for (const old of pending.docs.filter(doc => Date.now() - doc.data().createdAt > 75000)) {
      await db.runTransaction(async tx => {
        const receipt = await tx.get(old.ref);
        const receiptData = readPointOrder(uid, old.id, receipt.data());
        if (receiptData?.status !== "pending" || Date.now() < (receiptData.expiresAt || receiptData.createdAt + 75000)) return;
        const { state, walletRef } = await transactionWallet(db, tx, uid);
        state.balance += AI_PROFILE_PRICE; state.history.unshift({ label: "중단된 AI 생성 환불", amount: AI_PROFILE_PRICE, at: Date.now() });
        tx.set(walletRef, packWallet(uid, state)); tx.set(old.ref, packPointOrder(uid, old.id, { ...receiptData, status: "failed" }));
      });
    }
    const wallet = await db.runTransaction(async tx => { const { state, walletRef } = await transactionWallet(db, tx, uid); tx.set(walletRef, packWallet(uid, state)); return state; });
    if (req.url && new URL(req.url).searchParams.get("walletOnly") === "1") return NextResponse.json(wallet, { headers: { "Cache-Control": "no-store" } });
    const completed = await db.collection("pointWallets").doc(uid).collection("orders").where("status", "==", "done").limit(30).get();
    const generated = completed.docs.sort((a, b) => (b.data().createdAt || 0) - (a.data().createdAt || 0)).map(doc => ({ requestId: doc.id, image: storedProfileImage(readPointOrder(uid, doc.id, doc.data())) }));
    return NextResponse.json({ ...wallet, generated }, { headers: { "Cache-Control": "no-store" } });
  } catch(e) { return fail(e); }
}
export async function POST(req: Request) {
  try {
    const { db, uid, nickname } = await apiUser(req);
    const body = await req.json();
    if (body?.action === "generate" && !hasAIConsent(req, "image")) throw new ApiError(403, "AI 이미지 데이터 공유에 먼저 동의해 주세요.");
    if (!["buy", "equip", "generate", "apply-ai", "gift", "wallet-color"].includes(body?.action)) throw new ApiError(400, "요청을 확인해 줘.");
    await apiRateLimit(db, uid, "point-shop", 20);
    if (body.action === "wallet-color") {
      const color = WALLET_COLORS.find(c => c.id === body.color);
      if (!color) throw new ApiError(400, "팔레트에서 색을 골라 줘.");
      const result = await db.runTransaction(async tx => { const { state, walletRef } = await transactionWallet(db, tx, uid); state.walletColor = color.id; tx.set(walletRef, packWallet(uid, state)); return state; });
      return NextResponse.json(result);
    }
    if (body.action === "gift") {
      if (typeof body.toUid !== "string" || !body.toUid || body.toUid.includes("/") || body.toUid === uid || !Number.isSafeInteger(body.amount) || body.amount <= 0 || body.amount > 1000000 || typeof body.requestId !== "string" || !/^[a-zA-Z0-9-]{16,64}$/.test(body.requestId)) throw new ApiError(400, "받을 친구와 선물할 P를 확인해 줘. P는 1 이상의 정수로 적어 줘.");
      const giftRef = db.collection("pointWallets").doc(uid).collection("gifts").doc(body.requestId);
      const friendships = await db.collection("friends").where("users", "array-contains", uid).get();
      const friendship = friendships.docs.find(d => d.data().users?.includes(body.toUid));
      if (!friendship) throw new ApiError(403, "친구에게만 P를 선물할 수 있어.");
      const result = await db.runTransaction(async tx => {
        const [receipt, friend, recipient, sender] = await Promise.all([tx.get(giftRef), tx.get(friendship.ref), tx.get(db.collection("users").doc(body.toUid)), tx.get(db.collection("users").doc(uid))]);
        const prior = readPointGift(uid, body.requestId, receipt.data());
        const mine = await transactionWallet(db, tx, uid);
        if (prior) {
          if (prior.toUid !== body.toUid || prior.amount !== body.amount) throw new ApiError(409, "이미 처리된 선물이야. 새로 선택해 줘.");
          tx.set(mine.walletRef, packWallet(uid, mine.state));
          return mine.state;
        }
        if (!friend.data()?.users?.includes(uid) || !friend.data()?.users?.includes(body.toUid) || !recipient.exists || !sender.exists) throw new ApiError(403, "친구 정보를 다시 확인해 줘.");
        if (mine.state.balance < body.amount) throw new ApiError(400, "선물할 P가 부족해.");
        const theirs = await transactionWallet(db, tx, body.toUid);
        mine.state.balance -= body.amount; theirs.state.balance += body.amount;
        mine.state.history.unshift({ label: `${recipient.data()!.nickname}에게 P 선물`, amount: -body.amount, at: Date.now() });
        theirs.state.history.unshift({ label: `${sender.data()!.nickname || nickname}에게 받은 P 선물`, amount: body.amount, at: Date.now() });
        mine.state.history = mine.state.history.slice(0, 50); theirs.state.history = theirs.state.history.slice(0, 50);
        tx.set(mine.walletRef, packWallet(uid, mine.state)); tx.set(theirs.walletRef, packWallet(body.toUid, theirs.state));
        tx.set(giftRef, packPointGift(uid, body.requestId, { toUid: body.toUid, amount: body.amount, createdAt: Date.now() }));
        return mine.state;
      });
      return NextResponse.json(result);
    }
    if (body.action === "generate") {
      if (typeof body.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 300) throw new ApiError(400, "원하는 분위기를 300자 안으로 적어 줘.");
      if (!process.env.OPENAI_API_KEY) throw new ApiError(503, "AI 프로필 생성 연결을 준비 중이야. P는 차감되지 않았어.");
      if (typeof body.requestId !== "string" || !/^[a-zA-Z0-9-]{16,64}$/.test(body.requestId)) throw new ApiError(400, "생성 요청을 다시 보내 줘.");
      const order = db.collection("pointWallets").doc(uid).collection("orders").doc(body.requestId);
      const existing = await db.runTransaction(async tx => {
        const receipt = await tx.get(order);
        if (receipt.exists) {
          const saved = readPointOrder(uid, body.requestId, receipt.data())!;
          if (saved.status === "pending" && Date.now() > (saved.expiresAt || saved.createdAt + 75000)) {
            const { state, walletRef } = await transactionWallet(db, tx, uid);
            state.balance += AI_PROFILE_PRICE; state.history.unshift({ label: "중단된 AI 생성 환불", amount: AI_PROFILE_PRICE, at: Date.now() });
            tx.set(walletRef, packWallet(uid, state)); tx.set(order, packPointOrder(uid, body.requestId, { ...saved, status: "failed" }));
            return { ...saved, status: "failed" as const };
          }
          return saved;
        }
        const { state, walletRef } = await transactionWallet(db, tx, uid);
        if (state.balance < AI_PROFILE_PRICE) throw new ApiError(400, "P가 부족해. AI 프로필은 20P가 필요해.");
        state.balance -= AI_PROFILE_PRICE; state.history.unshift({ label: "AI 사진 프로필", amount: -AI_PROFILE_PRICE, at: Date.now() });
        tx.set(walletRef, packWallet(uid, state)); tx.set(order, packPointOrder(uid, body.requestId, { status: "pending", charged: AI_PROFILE_PRICE, createdAt: Date.now(), expiresAt: Date.now() + PROFILE_IMAGE_PENDING_MS }));
        return null;
      });
      if (existing?.status === "done") return NextResponse.json({ requestId: body.requestId, image: storedProfileImage(existing) });
      if (existing) throw new ApiError(existing.status === "failed" ? 410 : 409, existing.status === "failed" ? "실패한 요청은 환불됐어. 새로 생성해 줘." : "이미 만들고 있어. 잠시 후 다시 확인해 줘.");
      try {
        const { image, model } = await generateProfileImage(body.prompt.trim());
        await db.runTransaction(async tx => {
          const receipt = await tx.get(order);
          const saved = readPointOrder(uid, body.requestId, receipt.data());
          if (saved?.status !== "pending") throw Error("request expired");
          tx.set(order, packPointOrder(uid, body.requestId, { ...saved, status: "done", image, model }));
        });
        return NextResponse.json({ requestId: body.requestId, image });
      } catch (error) {
        await db.runTransaction(async tx => {
          const receipt = await tx.get(order); const saved = readPointOrder(uid, body.requestId, receipt.data()); if (saved?.status !== "pending") return;
          const { state, walletRef } = await transactionWallet(db, tx, uid);
          state.balance += AI_PROFILE_PRICE; state.history.unshift({ label: "AI 생성 실패 환불", amount: AI_PROFILE_PRICE, at: Date.now() });
          tx.set(walletRef, packWallet(uid, state)); tx.set(order, packPointOrder(uid, body.requestId, { ...saved, status: "failed" }));
        });
        throw new ApiError(error instanceof ProfileImageError ? error.status : 502, `${error instanceof ProfileImageError ? error.message : "AI가 프로필을 만들지 못했어."} 사용한 20P는 돌려줬어.`);
      }
    }
    const state = await db.runTransaction(async tx => {
      const generated = body.action === "apply-ai" && typeof body.requestId === "string" && /^[a-zA-Z0-9-]{16,64}$/.test(body.requestId) ? await tx.get(db.collection("pointWallets").doc(uid).collection("orders").doc(body.requestId)) : null;
      const { state, walletRef } = await transactionWallet(db, tx, uid);
      if (body.action === "apply-ai") {
        const saved = readPointOrder(uid, body.requestId, generated?.data());
        if (saved?.status !== "done") throw new ApiError(400, "완성된 프로필을 먼저 골라 줘.");
        tx.update(db.collection("users").doc(uid), { profileImage: storedProfileImage(saved), avatarEnabled: false });
      } else if (body.itemId === "none" && body.action === "equip") {
        if (!["frame", "bubble", "nickname", "duck", "background", "character"].includes(body.kind)) throw new ApiError(400, "꾸미기 종류를 확인해 줘.");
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
