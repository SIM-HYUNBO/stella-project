export type CosmeticKind = "frame" | "bubble" | "nickname" | "duck" | "background" | "character" | "homeHeader";
export const HOME_HEADER_COLORS: Record<string, { edge: string; shine: string }> = {
  "home-header-gold": { edge: "#bd862b", shine: "#ffe4a3" },
  "home-header-silver": { edge: "#8295a9", shine: "#e7f2ff" },
  "home-header-rose": { edge: "#b76a80", shine: "#ffe0eb" },
  "home-header-mint": { edge: "#419784", shine: "#baf3df" },
  "home-header-sapphire": { edge: "#526eb8", shine: "#c0d9ff" },
};
export const CHARACTER_IMAGES: Record<string, string> = {
  "character-skybot": "/characters/skybot.webp",
  "character-heartbot": "/characters/heartbot.webp",
  "character-sproutbot": "/characters/sproutbot.webp",
  "character-moonbot": "/characters/moonbot.webp",
  "character-glassesbot": "/characters/glassesbot.webp",
};
export const POINT_ITEMS = [
  { id: "home-header-gold", kind: "homeHeader", name: "골드 테두리", price: 15, detail: "홈 헤더를 감싸는 따뜻한 금빛" },
  { id: "home-header-silver", kind: "homeHeader", name: "실버 테두리", price: 15, detail: "서늘하고 맑은 은빛" },
  { id: "home-header-rose", kind: "homeHeader", name: "로즈 테두리", price: 15, detail: "부드럽게 빛나는 장밋빛" },
  { id: "home-header-mint", kind: "homeHeader", name: "민트 테두리", price: 15, detail: "산뜻하고 은은한 민트빛" },
  { id: "home-header-sapphire", kind: "homeHeader", name: "사파이어 테두리", price: 15, detail: "깊고 선명한 푸른빛" },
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
  {"id": "frame-mint", "kind": "frame", "name": "민트 캔디", "price": 15, "detail": "두 겹으로 빛나는 컬러 테두리"},
  {"id": "frame-rose", "kind": "frame", "name": "장미빛 리본", "price": 15, "detail": "두 겹으로 빛나는 컬러 테두리"},
  {"id": "frame-lavender", "kind": "frame", "name": "라벤더 유리", "price": 15, "detail": "두 겹으로 빛나는 컬러 테두리"},
  {"id": "frame-ocean", "kind": "frame", "name": "깊은 바다", "price": 15, "detail": "두 겹으로 빛나는 컬러 테두리"},
  {"id": "frame-peach", "kind": "frame", "name": "살구 젤리", "price": 15, "detail": "두 겹으로 빛나는 컬러 테두리"},
  {"id": "frame-moon", "kind": "frame", "name": "달빛 실버", "price": 15, "detail": "두 겹으로 빛나는 컬러 테두리"},
  {"id": "frame-rainbow", "kind": "frame", "name": "무지개 사탕", "price": 15, "detail": "두 겹으로 빛나는 컬러 테두리"},
  {"id": "bubble-mint", "kind": "bubble", "name": "민트 소다", "price": 20, "detail": "대화에 색감을 더하는 부드러운 재질"},
  {"id": "bubble-rose", "kind": "bubble", "name": "딸기 우유", "price": 20, "detail": "대화에 색감을 더하는 부드러운 재질"},
  {"id": "bubble-lavender", "kind": "bubble", "name": "보라 마카롱", "price": 20, "detail": "대화에 색감을 더하는 부드러운 재질"},
  {"id": "bubble-ocean", "kind": "bubble", "name": "파도 유리", "price": 20, "detail": "대화에 색감을 더하는 부드러운 재질"},
  {"id": "bubble-peach", "kind": "bubble", "name": "복숭아 젤리", "price": 20, "detail": "대화에 색감을 더하는 부드러운 재질"},
  {"id": "bubble-night", "kind": "bubble", "name": "별이 빛나는 밤", "price": 20, "detail": "대화에 색감을 더하는 부드러운 재질"},
  {"id": "bubble-lemon", "kind": "bubble", "name": "레몬 소르베", "price": 20, "detail": "대화에 색감을 더하는 부드러운 재질"},
  {"id": "nickname-mint", "kind": "nickname", "name": "민트 사인", "price": 10, "detail": "두 가지 빛으로 물드는 이름"},
  {"id": "nickname-rose", "kind": "nickname", "name": "로즈 사인", "price": 10, "detail": "두 가지 빛으로 물드는 이름"},
  {"id": "nickname-ocean", "kind": "nickname", "name": "바다빛 사인", "price": 10, "detail": "두 가지 빛으로 물드는 이름"},
  {"id": "nickname-sunset", "kind": "nickname", "name": "노을 사인", "price": 10, "detail": "두 가지 빛으로 물드는 이름"},
  {"id": "nickname-lavender", "kind": "nickname", "name": "라벤더 사인", "price": 10, "detail": "두 가지 빛으로 물드는 이름"},
  {"id": "nickname-ink", "kind": "nickname", "name": "잉크 사인", "price": 10, "detail": "두 가지 빛으로 물드는 이름"},
  {"id": "nickname-rainbow", "kind": "nickname", "name": "무지개 사인", "price": 10, "detail": "두 가지 빛으로 물드는 이름"},
  {"id": "nickname-gold", "kind": "nickname", "name": "골드 사인", "price": 10, "detail": "두 가지 빛으로 물드는 이름"},
  {"id": "background-mint", "kind": "background", "name": "민트 정원", "price": 20, "detail": "프로필에 펼쳐지는 은은한 그라데이션"},
  {"id": "background-rose", "kind": "background", "name": "장밋빛 아침", "price": 20, "detail": "프로필에 펼쳐지는 은은한 그라데이션"},
  {"id": "background-lavender", "kind": "background", "name": "보랏빛 꿈", "price": 20, "detail": "프로필에 펼쳐지는 은은한 그라데이션"},
  {"id": "background-ocean", "kind": "background", "name": "잔잔한 바다", "price": 20, "detail": "프로필에 펼쳐지는 은은한 그라데이션"},
  {"id": "background-peach", "kind": "background", "name": "복숭아 구름", "price": 20, "detail": "프로필에 펼쳐지는 은은한 그라데이션"},
  {"id": "background-night", "kind": "background", "name": "별빛 우주", "price": 20, "detail": "프로필에 펼쳐지는 은은한 그라데이션"},
  {"id": "background-lemon", "kind": "background", "name": "레몬빛 오후", "price": 20, "detail": "프로필에 펼쳐지는 은은한 그라데이션"},
  {"id": "duck-beret", "kind": "duck", "name": "화가 오리", "price": 15, "detail": "보라 베레모를 쓴 작은 화가"},
  {"id": "duck-party", "kind": "duck", "name": "파티 오리", "price": 15, "detail": "알록달록 생일 파티 모자"},
  {"id": "duck-flower", "kind": "duck", "name": "꽃핀 오리", "price": 15, "detail": "머리 위로 활짝 핀 꽃"},
  {"id": "duck-headphones", "kind": "duck", "name": "음악 오리", "price": 15, "detail": "하늘색 헤드폰으로 음악 감상"},
  {"id": "duck-wizard", "kind": "duck", "name": "마법사 오리", "price": 15, "detail": "별빛 보라 마법 모자"},
  {"id": "duck-bow", "kind": "duck", "name": "리본 오리", "price": 15, "detail": "분홍 리본으로 한껏 멋내기"},
  {"id": "duck-santa", "kind": "duck", "name": "산타 오리", "price": 15, "detail": "따뜻한 빨간 산타 모자"},
  {"id": "background-solid-white", "kind": "background", "name": "화이트 단색", "price": 10, "detail": "무늬·그라데이션·움직임 없는 깔끔한 배경"},
  {"id": "background-solid-cream", "kind": "background", "name": "크림 단색", "price": 10, "detail": "무늬·그라데이션·움직임 없는 깔끔한 배경"},
  {"id": "background-solid-sky", "kind": "background", "name": "하늘 단색", "price": 10, "detail": "무늬·그라데이션·움직임 없는 깔끔한 배경"},
  {"id": "background-solid-mint", "kind": "background", "name": "민트 단색", "price": 10, "detail": "무늬·그라데이션·움직임 없는 깔끔한 배경"},
  {"id": "background-solid-pink", "kind": "background", "name": "핑크 단색", "price": 10, "detail": "무늬·그라데이션·움직임 없는 깔끔한 배경"},
  {"id": "background-solid-lavender", "kind": "background", "name": "라벤더 단색", "price": 10, "detail": "무늬·그라데이션·움직임 없는 깔끔한 배경"},
  {"id": "background-solid-gray", "kind": "background", "name": "라이트 그레이 단색", "price": 10, "detail": "무늬·그라데이션·움직임 없는 깔끔한 배경"},
  {"id": "background-solid-navy", "kind": "background", "name": "네이비 단색", "price": 10, "detail": "무늬·그라데이션·움직임 없는 깔끔한 배경"},
  {"id": "character-skybot", "kind": "character", "name": "스카이봇", "price": 20, "detail": "AI 답변 옆과 화면 구석에 늘 함께하는 하늘빛 로봇"},
  {"id": "character-heartbot", "kind": "character", "name": "하트봇", "price": 20, "detail": "하트를 꼭 안고 있는 분홍빛 로봇"},
  {"id": "character-sproutbot", "kind": "character", "name": "새싹봇", "price": 20, "detail": "손 흔드는 새싹 머리 민트빛 로봇"},
  {"id": "character-moonbot", "kind": "character", "name": "달빛봇", "price": 20, "detail": "달빛 아래 눈 감고 쉬는 라벤더빛 로봇"},
  {"id": "character-glassesbot", "kind": "character", "name": "안경봇", "price": 20, "detail": "동그란 안경을 쓴 복숭아빛 로봇"},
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
  const allowance = paidMembership ? plan === "mega" ? 500 : plan === "premium" ? 200 : plan === "light" ? 10 : 0 : 0;
  const grant = Math.max(0, allowance - state.monthlyGranted);
  if (grant) { state.balance += grant; state.monthlyGranted += grant; state.history.unshift({ label: `${month} ${plan === "mega" ? "메가" : plan === "premium" ? "프리미엄" : "라이트"} 월 지급`, amount: grant, at: now }); }
  state.history = state.history.slice(0, 50);
  return state;
}
