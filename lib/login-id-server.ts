import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { normalizeLoginId } from "./login-id";

export function loginAlias(db: Firestore, id: string) {
  return db.collection("loginIdentity").doc(id);
}

export function privateAccount(db: Firestore, uid: string) {
  return db.collection("accountPrivate").doc(uid);
}

export function aliasBelongsToAnother(alias: DocumentSnapshot, uid: string) {
  return alias.exists && alias.data()?.uid !== uid;
}

export async function deleteAccountDocuments(db: Firestore, uid: string) {
  await db.runTransaction(async tx => {
    const personal = privateAccount(db, uid);
    const id = normalizeLoginId((await tx.get(personal)).data()?.loginId);
    if (id) {
      const alias = loginAlias(db, id);
      if ((await tx.get(alias)).data()?.uid === uid) tx.delete(alias);
    }
    tx.delete(personal);
    tx.delete(db.doc(`users/${uid}`));
    tx.delete(db.doc(`userActivity/${uid}`));
  });
}
