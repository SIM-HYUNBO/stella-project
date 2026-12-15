export const appPalettes = {
  original: { name: "와기 오리지널", colors: "와기 기본" },
  lavender: { name: "라벤더 호수", colors: "라벤더 · 청록색" },
  sunset: { name: "노을과 밤바다", colors: "다홍색 · 남색" },
  apricot: { name: "살구 소다", colors: "살구색 · 연한 민트" },
  strawberry: { name: "딸기 우유", colors: "연분홍 · 버건디" },
  space: { name: "은하수 항해", colors: "성운 보라 · 별빛 블루" },
  rainbow: { name: "프리즘 무지개", colors: "파스텔 무지개 · 오로라" },
} as const;

export type AppPalette = keyof typeof appPalettes;

export function isPremiumPalette(palette: AppPalette) {
  return palette === "space" || palette === "rainbow";
}

export function isAppPalette(value: unknown): value is AppPalette {
  return typeof value === "string" && Object.hasOwn(appPalettes, value);
}
