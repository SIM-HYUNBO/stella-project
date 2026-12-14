export const appPalettes = {
  original: { name: "와기 오리지널", colors: "와기 기본" },
  lavender: { name: "라벤더 호수", colors: "라벤더 · 청록색" },
  cloud: { name: "구름 한 조각", colors: "아이보리 · 연파랑" },
  sunset: { name: "노을과 밤바다", colors: "다홍색 · 남색" },
} as const;

export type AppPalette = keyof typeof appPalettes;

export function isAppPalette(value: unknown): value is AppPalette {
  return typeof value === "string" && Object.hasOwn(appPalettes, value);
}
