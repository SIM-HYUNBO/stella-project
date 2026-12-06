"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/app/firebase";
import type { ChatIdentity } from "@/lib/unread-messages";

const Context = createContext<ChatIdentity[]>([]);
export function useActiveChatUsers() { return useContext(Context); }
export default function ActiveChatUsers({ children }: { children: ReactNode }) {
  const [people, setPeople] = useState<ChatIdentity[]>([]);
  useEffect(() => {
    let stop = () => {};
    const stopAuth = onAuthStateChanged(auth, user => {
      stop(); setPeople([]);
      if (!user) return;
      stop = onSnapshot(collection(db, "users"), snap => {
        const next = snap.docs.map(doc => ({ uid: doc.id, nickname: doc.data().nickname as string })).filter(person => !!person.nickname);
        setPeople(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
      }, () => {});
    });
    return () => { stopAuth(); stop(); };
  }, []);
  return <Context.Provider value={people}>{children}</Context.Provider>;
}
