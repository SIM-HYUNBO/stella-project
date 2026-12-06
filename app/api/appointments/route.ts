import { NextResponse } from "next/server";
import { apiUser, ApiError, apiRateLimit } from "@/lib/api-user";
import { appointmentCalendarEvent, appointmentInput, validAppointmentId, type Appointment, type AppointmentContext } from "@/lib/appointments";

const json = (data: object, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const idOK = (id: unknown): id is string => typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
type Session = Awaited<ReturnType<typeof apiUser>>;

async function chatContext(session: Session, input: AppointmentContext) {
  const { db, uid, nickname } = session;
  if (input?.kind === "dm" && idOK(input.peerUid) && input.peerUid !== uid) {
    const [peer, friends] = await Promise.all([
      db.collection("users").doc(input.peerUid).get(),
      db.collection("friends").where("users", "array-contains", uid).get(),
    ]);
    if (!peer.exists || !friends.docs.some(d => d.data().users?.includes(input.peerUid))) throw new ApiError(403, "대화할 수 있는 친구에게만 약속을 보낼 수 있어.");
    const identities = [uid, input.peerUid, nickname, peer.data()!.nickname];
    const blocks = await db.collection("blocked").where("user_id", "in", identities).get();
    if (blocks.docs.some(d => identities.includes(d.data().target_id) || identities.includes(d.data().target_uid) || identities.includes(d.data().target_name))) throw new ApiError(403, "차단된 친구에게는 약속을 보낼 수 없어.");
    return { members: { [uid]: nickname, [peer.id]: peer.data()!.nickname as string }, sourceUrl: `/avatar?open=${encodeURIComponent(nickname)}`, roomRef: null };
  }
  if ((input?.kind === "group" || input?.kind === "meeting") && idOK(input.roomId)) {
    const collection = input.kind === "group" ? "group_rooms" : "meeting_rooms";
    const roomRef = db.collection(collection).doc(input.roomId);
    const room = await roomRef.get(); const names = room.data()?.members;
    if (!Array.isArray(names) || !names.includes(nickname)) throw new ApiError(403, "참여 중인 방에서만 약속을 만들 수 있어.");
    const unique = Array.from(new Set<string>(names));
    if (unique.length > 100) throw new ApiError(400, "약속은 100명 이하의 방에서 만들 수 있어.");
    const people = await Promise.all(unique.map(name => db.collection("users").where("nickname", "==", name).limit(1).get()));
    const members: Record<string, string> = {};
    people.forEach(snap => { if (snap.docs[0]) members[snap.docs[0].id] = snap.docs[0].data().nickname; });
    if (!members[uid]) throw new ApiError(403, "방 참여 정보를 다시 확인해 줘.");
    return { members, sourceUrl: `/${input.kind === "group" ? "groupchat" : "meetingroom"}?room=${input.roomId}`, roomRef };
  }
  throw new ApiError(400, "약속을 보낼 채팅방을 확인해 줘.");
}

export async function POST(req: Request) {
  try {
    const session = await apiUser(req); const { db, uid, nickname, admin } = session;
    const raw = await req.text(); if (raw.length > 5000) throw new ApiError(400, "약속 내용이 너무 길어.");
    let body; try { body = JSON.parse(raw); } catch { throw new ApiError(400, "약속 내용을 확인해 줘."); }
    if (!validAppointmentId(body?.id)) throw new ApiError(400, "약속 주소를 확인해 줘.");
    const ref = db.collection("appointments").doc(body.id);
    if (body.action === "create") {
      const data = appointmentInput(body, Date.now()); if (!data) throw new ApiError(400, "제목과 미래 날짜, 시작·종료 시간을 확인해 줘. 시간은 한국 시간 기준이야.");
      const chat = await chatContext(session, body.context);
      const context: AppointmentContext = body.context.kind === "dm" ? { kind: "dm", peerUid: body.context.peerUid } : { kind: body.context.kind, roomId: body.context.roomId };
      await apiRateLimit(db, uid, "appointment-create", 10);
      const created = await db.runTransaction(async tx => {
        const previous = await tx.get(ref);
        if (previous.exists) {
          if (previous.data()?.creatorUid !== uid) throw new ApiError(409, "새 약속을 작성해 줘.");
          return false;
        }
        if (chat.roomRef && !(await tx.get(chat.roomRef)).data()?.members?.includes(nickname)) throw new ApiError(403, "더 이상 참여 중인 방이 아니야.");
        const messageRef = context.kind === "dm" ? db.collection("messages").doc(body.id) : chat.roomRef!.collection("messages").doc(body.id);
        if ((await tx.get(messageRef)).exists) throw new ApiError(409, "약속을 새로 작성해 줘.");
        const participantUids = Object.keys(chat.members);
        const appointment: Appointment = { ...data, creatorUid: uid, participantUids, names: chat.members,
          responses: Object.fromEntries(participantUids.map(id => [id, id === uid ? "going" : "pending"])),
          status: "open", context, sourceUrl: chat.sourceUrl, createdAt: Date.now() };
        tx.set(ref, appointment);
        tx.set(db.collection("calendar_events").doc(`appointment_${body.id}_${uid}`), appointmentCalendarEvent(appointment, body.id, uid));
        const message = { from: nickname, fromUid: uid, content: `📅 ${data.title}`, type: "appointment", appointmentId: body.id, createdAt: admin.firestore.FieldValue.serverTimestamp(), readBy: [nickname] };
        if (body.context.kind === "dm") {
          tx.set(messageRef, { ...message, toUid: body.context.peerUid, to: chat.members[body.context.peerUid] });
        } else {
          tx.set(messageRef, message);
        }
        return true;
      });
      return json({ ok: true, created, toNicknames: Object.entries(chat.members).filter(([id]) => id !== uid).map(([, name]) => name), sourceUrl: chat.sourceUrl });
    }
    if (body.action !== "respond" && body.action !== "cancel") throw new ApiError(400, "약속 응답을 확인해 줘.");
    if (body.action === "respond" && !["going", "declined"].includes(body.response)) throw new ApiError(400, "참석 또는 불참을 골라 줘.");
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref); const appointment = snap.data() as Appointment | undefined;
      if (!appointment || !appointment.participantUids.includes(uid)) throw new ApiError(403, "초대받은 사람만 응답할 수 있어.");
      if (appointment.status === "cancelled") throw new ApiError(409, "취소된 약속이야.");
      if (body.action === "cancel") {
        if (appointment.creatorUid !== uid) throw new ApiError(403, "약속을 만든 사람만 취소할 수 있어.");
        tx.update(ref, { status: "cancelled" });
        for (const member of appointment.participantUids) tx.delete(db.collection("calendar_events").doc(`appointment_${body.id}_${member}`));
      } else {
        if (appointment.context.kind !== "dm") {
          const room = await tx.get(db.collection(appointment.context.kind === "group" ? "group_rooms" : "meeting_rooms").doc(appointment.context.roomId));
          if (!room.data()?.members?.includes(nickname)) throw new ApiError(403, "더 이상 참여 중인 방이 아니야.");
        }
        if (Date.parse(`${appointment.date}T${appointment.endTime}:00+09:00`) <= Date.now()) throw new ApiError(409, "이미 끝난 약속이야.");
        const updated = { ...appointment, responses: { ...appointment.responses, [uid]: body.response } } as Appointment;
        tx.update(ref, { responses: updated.responses });
        const calendar = db.collection("calendar_events").doc(`appointment_${body.id}_${uid}`);
        if (body.response === "going") tx.set(calendar, appointmentCalendarEvent(updated, body.id, uid)); else tx.delete(calendar);
      }
    });
    return json({ ok: true });
  } catch (error) { return json({ error: error instanceof ApiError ? error.message : "약속을 저장하지 못했어. 다시 시도해 줘." }, error instanceof ApiError ? error.status : 500); }
}
