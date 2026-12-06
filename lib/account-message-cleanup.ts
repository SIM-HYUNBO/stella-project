import type { firestore } from "firebase-admin";

// Read history can remain; undelivered/unread DMs must not leave an unreachable badge.
export async function deleteUnreadAccountMessages(db: firestore.Firestore, uid: string, nickname: string) {
  for (const source of [db.collection("messages").where("fromUid", "==", uid), db.collection("messages").where("from", "==", nickname)]) {
    let cursor: firestore.QueryDocumentSnapshot | undefined;
    for (;;) {
      const page = await (cursor ? source.startAfter(cursor) : source).limit(200).get();
      if (!page.docs.length) break;
      const batch = db.batch(); let changes = 0;
      for (const message of page.docs) {
        const data = message.data();
        if (data.fromUid && data.fromUid !== uid) continue;
        if (typeof data.to !== "string" || (Array.isArray(data.readBy) && data.readBy.includes(data.to))) continue;
        batch.delete(message.ref); changes++;
      }
      if (changes) await batch.commit();
      cursor = page.docs[page.docs.length - 1];
      if (page.docs.length < 200) break;
    }
  }
}
