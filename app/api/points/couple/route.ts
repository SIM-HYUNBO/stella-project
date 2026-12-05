import { NextResponse } from "next/server";
import { apiUser, apiRateLimit, ApiError } from "@/lib/api-user";
import { packWallet, transactionWallet, packPointOrder, readPointOrder } from "@/lib/points-server";
import { sendUserPush } from "@/lib/push-delivery";
import { COUPLE_DESIGNS, COUPLE_PROFILE_PRICE, CoupleProfile, coupleProfileImage } from "@/lib/couple-profiles";
export const dynamic = "force-dynamic";
function fail(e: unknown) { return NextResponse.json({ error: e instanceof ApiError ? e.message : "커플 프로필을 처리하지 못했어. 같은 요청으로 다시 확인해 줘." }, { status: e instanceof ApiError ? e.status : 500 }); }
function read(id: string, data: FirebaseFirestore.DocumentData | undefined): CoupleProfile | null {
  if (!data || typeof data.fromUid !== "string") return null;
  const order = readPointOrder(data.fromUid, id, data);
  const value = order?.design as CoupleProfile | undefined;
  if (!value || value.id !== id || value.fromUid !== data.fromUid) throw new ApiError(409, "커플 프로필 요청 확인이 필요해.");
  return value;
}
function packed(value: CoupleProfile) { return { ...packPointOrder(value.fromUid, value.id, { status: "done", createdAt: value.createdAt, charged: COUPLE_PROFILE_PRICE, design: value }), fromUid: value.fromUid, participants: [value.fromUid, value.toUid] }; }
export async function GET(req: Request) {
  try {
    const { db, uid } = await apiUser(req);
    const snap = await db.collection("coupleProfiles").where("participants", "array-contains", uid).get();
    const items = snap.docs.map(d => read(d.id, d.data())).filter((v): v is CoupleProfile => !!v && (v.fromUid === uid || v.toUid === uid)).sort((a,b) => b.createdAt-a.createdAt).slice(0,100);
    return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) { return fail(e); }
}
export async function POST(req: Request) {
  try {
    const { db, uid, nickname, admin } = await apiUser(req);
    const body = await req.json();
    if (!["create", "accept", "decline", "cancel", "apply"].includes(body?.action)) throw new ApiError(400, "요청을 확인해 줘.");
    await apiRateLimit(db, uid, "couple-profile", 15);
    if (body.action === "create") {
      if (typeof body.toUid !== "string" || !body.toUid || body.toUid.includes("/") || body.toUid === uid || !COUPLE_DESIGNS.some(d => d.id === body.theme) || typeof body.requestId !== "string" || !/^[a-zA-Z0-9-]{16,64}$/.test(body.requestId)) throw new ApiError(400, "친구와 디자인을 선택해 줘.");
      const id = `${uid}_${body.requestId}`, ref = db.collection("coupleProfiles").doc(id);
      const friends = await db.collection("friends").where("users", "array-contains", uid).get();
      const friendship = friends.docs.find(d => d.data().users?.includes(body.toUid));
      if (!friendship) throw new ApiError(403, "친구에게만 요청할 수 있어.");
      const result = await db.runTransaction(async tx => {
        const [receipt, friend, target, sender] = await Promise.all([tx.get(ref), tx.get(friendship.ref), tx.get(db.collection("users").doc(body.toUid)), tx.get(db.collection("users").doc(uid))]);
        const prior = read(id, receipt.data());
        if (prior) { if (prior.toUid !== body.toUid || prior.theme !== body.theme) throw new ApiError(409, "같은 요청의 디자인이나 친구를 바꿀 수 없어."); return { item: prior, created: false, pushEnabled: false }; }
        if (!target.exists || !sender.exists || !friend.data()?.users?.includes(uid) || !friend.data()?.users?.includes(body.toUid)) throw new ApiError(403, "친구 정보를 다시 확인해 줘.");
        const { state, walletRef } = await transactionWallet(db, tx, uid);
        if (state.balance < COUPLE_PROFILE_PRICE) throw new ApiError(400, "커플 프로필은 30P가 필요해.");
        state.balance -= COUPLE_PROFILE_PRICE; state.history.unshift({ label: `${target.data()!.nickname}와 커플 프로필`, amount: -COUPLE_PROFILE_PRICE, at: Date.now() }); state.history = state.history.slice(0,50);
        const item: CoupleProfile = { id, fromUid: uid, toUid: body.toUid, fromName: nickname, toName: target.data()!.nickname, theme: body.theme, status: "pending", createdAt: Date.now() };
        tx.set(walletRef, packWallet(uid,state)); tx.set(ref,packed(item));
        tx.set(db.collection("notifications").doc(item.toName).collection("items").doc(`couple-${id}`), { title: "커플 프로필 요청", message: `${nickname}님이 함께할 프로필을 골랐어. 수락할까?`, from: nickname, url: "/points?tab=couple", read: false, createdAt: new Date() });
        return { item, created: true, pushEnabled: target.data()!.pushEnabled !== false };
      });
      if (result.created && result.pushEnabled && admin) {
        const title = "커플 프로필 요청", message = `${nickname}님이 커플 프로필을 요청했어!`, url = new URL("/points?tab=couple", req.url).toString();
        await sendUserPush(db, admin.messaging(), result.item.toName, { data: { title, body: message, url }, webpush: { notification: { title, body: message, icon: "/wag.png", tag: `couple-${id}` }, fcmOptions: { link: url } }, apns: { payload: { aps: { alert: { title, body: message }, sound: "default" } } } }).catch(() => {});
      }
      return NextResponse.json({ item: result.item });
    }
    if (typeof body.id !== "string" || !body.id || body.id.includes("/") || body.id.length > 200) throw new ApiError(400, "요청을 선택해 줘.");
    const ref = db.collection("coupleProfiles").doc(body.id);
    const item = await db.runTransaction(async tx => {
      const saved = read(body.id, (await tx.get(ref)).data());
      if (!saved) throw new ApiError(404, "요청을 찾지 못했어.");
      const incoming = uid === saved.toUid, outgoing = uid === saved.fromUid;
      if ((!incoming && !outgoing) || ((body.action === "accept" || body.action === "decline") && !incoming) || (body.action === "cancel" && !outgoing)) throw new ApiError(403, "이 요청을 처리할 수 없어.");
      if (body.action === "apply") {
        if (saved.status !== "accepted") throw new ApiError(400, "친구가 수락한 디자인만 적용할 수 있어.");
        tx.update(db.collection("users").doc(uid), { profileImage: coupleProfileImage(saved.theme, outgoing ? "left" : "right"), avatarEnabled: false }); return saved;
      }
      if (saved.status !== "pending") return saved;
      if (body.action === "accept") {
        const [sender, recipient] = await Promise.all([tx.get(db.collection("users").doc(saved.fromUid)), tx.get(db.collection("users").doc(saved.toUid))]);
        if (!sender.exists || !recipient.exists) throw new ApiError(404, "프로필 정보를 다시 확인해 줘.");
        tx.update(sender.ref, { profileImage: coupleProfileImage(saved.theme,"left"), avatarEnabled: false });
        tx.update(recipient.ref, { profileImage: coupleProfileImage(saved.theme,"right"), avatarEnabled: false });
        saved.status = "accepted";
      } else {
        const { state, walletRef } = await transactionWallet(db,tx,saved.fromUid);
        state.balance += COUPLE_PROFILE_PRICE; state.history.unshift({ label: "커플 프로필 요청 환불", amount: COUPLE_PROFILE_PRICE, at: Date.now() }); state.history = state.history.slice(0,50);
        tx.set(walletRef,packWallet(saved.fromUid,state)); saved.status = body.action === "decline" ? "declined" : "cancelled";
      }
      tx.set(ref,packed(saved)); return saved;
    });
    return NextResponse.json({ item });
  } catch(e) { return fail(e); }
}
