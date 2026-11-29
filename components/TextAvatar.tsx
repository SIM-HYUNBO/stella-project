"use client";

import Image from "next/image";
import { DuckBadge, usePointCosmetics } from "./PointCosmetics";

interface Props {
  nickname: string;
  size?: number;
  profileImage?: string | null;
  fill?: boolean;
}

export default function TextAvatar({ nickname, size = 40, profileImage, fill = false }: Props) {
  const cosmetics = usePointCosmetics(nickname);
  const initials = nickname?.slice(0, 2) || "유저";

  const picture = fill ? (profileImage ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={profileImage} alt="profile" className="w-full h-full object-cover rounded-full" />
    ) : (
      <div className="w-full h-full rounded-full bg-sky-500 text-white font-bold flex items-center justify-center text-sm">
        {initials}
      </div>
    )) : profileImage ? (
    <Image src={profileImage} alt="profile" width={size} height={size} className="rounded-full object-cover" />
  ) : (
    <div className="rounded-full bg-sky-500 text-white font-bold flex items-center justify-center" style={{ width: size, height: size, fontSize: size * 0.45 }}>
      {initials}
    </div>
  );
  return <span className="points-avatar" data-frame={cosmetics.frame} style={fill ? { width: "100%", height: "100%" } : { width: size, height: size }}>{picture}<DuckBadge outfit={cosmetics.duck} /></span>;
}
