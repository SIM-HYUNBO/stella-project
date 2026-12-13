import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/app/firebase";

export function useRoomMemberPhotos(roomMembers: string[] | undefined) {
  const [memberPhotos, setMemberPhotos] = useState<Record<string, string>>({});
  const memberKey = JSON.stringify(roomMembers ?? []);
  useEffect(() => {
    const names: string[] = JSON.parse(memberKey);
    setMemberPhotos({});
    const stops: (() => void)[] = [];
    for (let i = 0; i < names.length; i += 30) {
      const members = names.slice(i, i + 30);
      stops.push(onSnapshot(query(collection(db, "users"), where("nickname", "in", members)), snapshot => {
        setMemberPhotos(current => {
          const next = { ...current };
          members.forEach(name => { delete next[name]; });
          snapshot.forEach(doc => {
            const { nickname, profileImage } = doc.data();
            if (typeof profileImage === "string" && profileImage) next[nickname] = profileImage;
          });
          return next;
        });
      }, () => {}));
    }
    return () => stops.forEach(stop => stop());
  }, [memberKey]);
  return memberPhotos;
}
