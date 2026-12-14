export const appPalettes = {
  lavender: { name: "라벤더 호수", colors: "라벤더 · 청록색", background: "#eee5fa", accent: "#007b75" },
  cloud: { name: "구름 한 조각", colors: "아이보리 · 연파랑", background: "#fdf7e8", accent: "#a9d8f7" },
  original: { name: "와기 오리지널", colors: "와기 기본", background: "#f0f9ff", accent: "#38bdf8" },
  sunset: { name: "노을과 밤바다", colors: "다홍색 · 남색", background: "#ffd9d2", accent: "#24365a" },
} as const;

export type AppPalette = keyof typeof appPalettes;

export function isAppPalette(value: unknown): value is AppPalette {
  return typeof value === "string" && Object.hasOwn(appPalettes, value);
}
