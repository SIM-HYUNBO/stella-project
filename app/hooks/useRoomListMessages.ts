import { useEffect, useState } from "react";
import { collection, onSnapshot, type QueryDocumentSnapshot } from "firebase/firestore";
import { db } from "@/app/firebase";
import { describeChatListMessage, latestChatMessage, type ChatListPreview } from "@/lib/chat-preview";
import { readHiddenChatMessages, watchHiddenChatMessages } from "@/lib/hidden-chat-messages";

export function useRoomListMessages(root: "group_rooms" | "meeting_rooms", roomIds: string[], nickname: string | null, uid: string | null) {
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [roomPreviews, setRoomPreviews] = useState<Record<string, ChatListPreview>>({});
  const roomKey = JSON.stringify(roomIds);

  useEffect(() => {
    if (!nickname || !uid) return;
    const ids: string[] = JSON.parse(roomKey);
    const unsubs = ids.map(roomId => {
      const scope = JSON.stringify([uid, roomId]);
      let documents: QueryDocumentSnapshot[] = [];
      const updatePreview = () => {
        const hiddenIds = readHiddenChatMessages(root, scope);
        const last = latestChatMessage(documents.filter(doc => !hiddenIds.has(doc.id)));
        setRoomPreviews(prev => ({ ...prev, [roomId]: describeChatListMessage(last?.data()) }));
      };
      const unsubscribeHidden = watchHiddenChatMessages(root, scope, updatePreview);
      const unsubscribe = onSnapshot(collection(db, root, roomId, "messages"), (snap) => {
        documents = snap.docs;
        const count = documents.filter((doc) => {
          const data = doc.data();
          return data.from !== nickname && !(data.readBy || []).includes(nickname);
        }).length;
        setUnreadCounts(prev => ({ ...prev, [roomId]: count }));
        updatePreview();
      });
      return () => { unsubscribe(); unsubscribeHidden(); };
    });
    return () => unsubs.forEach(unsubscribe => unsubscribe());
  }, [roomKey, root, nickname, uid]);

  return { unreadCounts, roomPreviews };
}
