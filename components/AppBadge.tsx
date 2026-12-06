"use client";
import { useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "@/app/firebase";
import { useHiddenFriends } from "@/components/HiddenFriends";
import { useActiveChatUsers } from "@/components/ActiveChatUsers";
import { existingSenderCounts, type UnreadMessage } from "@/lib/unread-messages";
import { collection, doc, getCountFromServer, getDocsFromServer, query, where, onSnapshot, type Query } from "firebase/firestore";

export async function countUnread(source: Query, nickname: string, hiddenNames: ReadonlySet<string> = new Set()) {
  const own = where("from", "==", nickname);
  const read = where("readBy", "array-contains", nickname);
  try {
    const counts = await Promise.all([source, query(source, own), query(source, read), query(source, own, read)].map(getCountFromServer));
    const [total, mine, seen, mineSeen] = counts.map(result => result.data().count);
    const hidden = await Promise.all(Array.from(hiddenNames).filter(name => name !== nickname).map(async name => {
      const sender = where("from", "==", name);
      const [all, readByMe] = await Promise.all([getCountFromServer(query(source, sender)), getCountFromServer(query(source, sender, read))]);
      return all.data().count - readByMe.data().count;
    }));
    return Math.max(0, total - mine - seen + mineSeen - hidden.reduce((sum, count) => sum + count, 0));
  } catch (error) {
    if ((error as { code?: string })?.code !== "failed-precondition") throw error;
    // Keep counts correct while the production index is being built.
    const snapshot = await getDocsFromServer(source);
    return snapshot.docs.filter(message => message.data().from !== nickname && !hiddenNames.has(message.data().from) && !message.data().readBy?.includes(nickname)).length;
  }
}

export default function AppBadge() {
  const people = useActiveChatUsers();
  const { ready, names } = useHiddenFriends();
  useEffect(() => {
    if (!ready || !navigator.setAppBadge || !navigator.clearAppBadge) return;
    let stopProfile = () => {}, stopCounts = () => {};
    const clear = () => { void navigator.clearAppBadge().catch(() => {}); };
    const stopAuth = onAuthStateChanged(auth, user => {
      stopProfile(); stopCounts(); clear();
      if (!user) return;
      let current: string | undefined;
      stopProfile = onSnapshot(doc(db, "users", user.uid), profile => {
        const nickname: string | undefined = profile.data()?.nickname;
        if (current === nickname) return;
        current = nickname; stopCounts(); clear();
        if (!nickname) return;
        const sources = new Map<string, Query>();
        let dm: UnreadMessage[] = [], groupTotal = 0;
        const updateBadge = () => {
          if (!active) return;
          const counts = existingSenderCounts(dm, nickname, people);
          const total = groupTotal + Object.entries(counts).reduce((sum, [sender, count]) => names.has(sender) ? sum : sum + count, 0);
          if (total) void navigator.setAppBadge(total).catch(() => {}); else clear();
        };
        let active = true, generation = 0;
        const refresh = async () => {
          if (!active || document.hidden) return;
          const stamp = ++generation;
          try {
            const counts = await Promise.all(Array.from(sources.values(), source => countUnread(source, nickname, names)));
            if (!active || stamp !== generation) return;
            groupTotal = counts.reduce((sum, count) => sum + count, 0);
            updateBadge();
          } catch { /* Keep the last known badge while offline. */ }
        };
        const stops = ["group_rooms", "meeting_rooms"].map(group => onSnapshot(
          query(collection(db, group), where("members", "array-contains", nickname)), rooms => {
            const previous = Array.from(sources.keys()).filter(key => key.startsWith(group + "/"));
            const next = rooms.docs.map(room => `${group}/${room.id}`);
            if (previous.length === next.length && next.every(key => sources.has(key))) return;
            previous.forEach(key => sources.delete(key));
            rooms.docs.forEach(room => sources.set(`${group}/${room.id}`, collection(db, group, room.id, "messages")));
            void refresh();
          },
        ));
        const trigger = () => { void refresh(); };
        stops.push(onSnapshot(query(collection(db, "messages"), where("to", "==", nickname)), snap => {
          dm = snap.docs.map(doc => doc.data() as UnreadMessage); updateBadge();
        }));
        const timer = window.setInterval(trigger, 30000);
        let readTimer: number | undefined;
        const afterRead = () => { window.clearTimeout(readTimer); readTimer = window.setTimeout(trigger, 500); };
        document.addEventListener("visibilitychange", trigger);
        window.addEventListener("wagie:messages-read", afterRead);
        trigger();
        stopCounts = () => {
          active = false; stops.forEach(stop => stop()); window.clearInterval(timer); window.clearTimeout(readTimer);
          document.removeEventListener("visibilitychange", trigger);
          window.removeEventListener("wagie:messages-read", afterRead);
        };
      });
    });
    return () => { stopAuth(); stopProfile(); stopCounts(); clear(); };
  }, [ready, names, people]);
  return null;
}
