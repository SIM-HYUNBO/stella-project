import type { CSSProperties } from "react";

export const WALLPAPERS = [
  { id: "wallpaper-daytrip", label: "하늘 비행", image: "/chat-themes/wallpaper-daytrip.webp" },
  { id: "wallpaper-dreamland", label: "꿈나라", image: "/chat-themes/wallpaper-dreamland.webp" },
  { id: "wallpaper-starrynight", label: "별빛 밤", image: "/chat-themes/wallpaper-starrynight.webp" },
  { id: "wallpaper-snowyday", label: "눈 오는 날", image: "/chat-themes/wallpaper-snowyday.png" },
] as const;

export function findWallpaper(themeId: string) {
  return WALLPAPERS.find(w => w.id === themeId);
}

/** 배경 이미지 위에 반투명 화이트를 덮어서 메시지 말풍선이 잘 보이게 함. */
export function wallpaperBackground(image: string): CSSProperties {
  return {
    backgroundImage: `linear-gradient(rgba(255,255,255,0.6), rgba(255,255,255,0.6)), url("${image}")`,
    backgroundSize: "cover, cover",
    backgroundPosition: "center, center bottom",
    backgroundRepeat: "no-repeat, no-repeat",
    backgroundAttachment: "scroll",
  };
}
