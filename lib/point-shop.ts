export type CosmeticKind = "frame" | "bubble" | "nickname" | "duck" | "background";
export const POINT_ITEMS = [
  { id: "frame-water", kind: "frame", name: "물방울 액자", price: 15, detail: "맑은 하늘색 유리 테두리" },
  { id: "frame-jelly", kind: "frame", name: "젤리 액자", price: 15, detail: "분홍과 보라가 흐르는 테두리" },
  { id: "frame-star", kind: "frame", name: "별빛 액자", price: 15, detail: "반짝이는 금빛 테두리" },
  { id: "bubble-glass", kind: "bubble", name: "유리 말풍선", price: 20, detail: "투명하고 윤기 나는 재질" },
  { id: "bubble-cloud", kind: "bubble", name: "구름 말풍선", price: 20, detail: "폭신한 흰 구름 재질" },
  { id: "bubble-pudding", kind: "bubble", name: "푸딩 말풍선", price: 20, detail: "달콤한 노란 푸딩 재질" },
  { id: "nickname-gradient", kind: "nickname", name: "오로라 닉네임", price: 10, detail: "하늘·보라·분홍 그라데이션" },
  { id: "nickname-sparkle", kind: "nickname", name: "별빛 닉네임", price: 10, detail: "은은하게 반짝이는 글씨" },
  { id: "duck-cap", kind: "duck", name: "야구모자 오리", price: 15, detail: "내 프로필 옆 작은 오리" },
  { id: "duck-scarf", kind: "duck", name: "목도리 오리", price: 15, detail: "포근한 겨울 오리" },
  { id: "duck-crown", kind: "duck", name: "왕관 오리", price: 15, detail: "나만의 작은 왕관" },
  { id: "background-rain", kind: "background", name: "비 오는 창문", price: 20, detail: "프로필 뒤로 떨어지는 빗방울" },
  { id: "background-sunset", kind: "background", name: "노을 배경", price: 20, detail: "분홍빛으로 물드는 하늘" },
  { id: "background-snow", kind: "background", name: "눈 내리는 밤", price: 20, detail: "조용히 흐르는 눈송이" },
] as const;
export const AI_PROFILE_PRICE = 20;
export type CosmeticSelection = Partial<Record<CosmeticKind, string>>;
export type PointHistory = { label: string; amount: number; at: number };
export type PointWallet = { balance: number; owned: string[]; equipped: CosmeticSelection; month: string; monthlyGranted: number; history: PointHistory[]; walletColor?: string };
export function validCosmetics(value: unknown): CosmeticSelection {
  const input = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return Object.fromEntries(POINT_ITEMS.filter(item => input[item.kind] === item.id).map(item => [item.kind, item.id]));
}
export function pointMonth(now: number) { return new Date(now + 9 * 3600000).toISOString().slice(0, 7); }
export function settlePoints(previous: PointWallet | null, plan: string, paidMembership: boolean, now: number): PointWallet {
  const state: PointWallet = previous ? { ...previous, owned: [...previous.owned], equipped: { ...previous.equipped }, history: [...previous.history] } : { balance: 100, owned: [], equipped: {}, month: "", monthlyGranted: 0, history: [{ label: "처음 만난 선물", amount: 100, at: now }] };
  const month = pointMonth(now);
  if (state.month !== month) { state.month = month; state.monthlyGranted = 0; }
  const allowance = paidMembership ? plan === "premium" ? 200 : plan === "light" ? 10 : 0 : 0;
  const grant = Math.max(0, allowance - state.monthlyGranted);
  if (grant) { state.balance += grant; state.monthlyGranted += grant; state.history.unshift({ label: `${month} ${plan === "premium" ? "프리미엄" : "라이트"} 월 지급`, amount: grant, at: now }); }
  state.history = state.history.slice(0, 50);
  return state;
}
