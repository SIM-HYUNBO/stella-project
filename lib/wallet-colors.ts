export const WALLET_COLORS = [
  { id: "navy", name: "미드나잇 네이비", top: "#344c68", bottom: "#1c304a", ink: "#e8edf4", muted: "#9fb4ca" },
  { id: "sky", name: "소프트 블루", top: "#719ec2", bottom: "#3c6388", ink: "#f1f9ff", muted: "#d0e5f6" },
  { id: "lavender", name: "더스티 라벤더", top: "#9c86b2", bottom: "#67547e", ink: "#fff6ff", muted: "#e6d5f2" },
  { id: "rose", name: "로즈 핑크", top: "#bd8c9e", bottom: "#88576d", ink: "#fff6fa", muted: "#f0d4df" },
  { id: "mint", name: "세이지 민트", top: "#81aaa2", bottom: "#46766e", ink: "#f3fffb", muted: "#cce7df" },
  { id: "cream", name: "허니 크림", top: "#eddbb2", bottom: "#c5a873", ink: "#51422c", muted: "#7b6743" },
  { id: "cocoa", name: "코코아 브라운", top: "#98796d", bottom: "#60483f", ink: "#fff6ed", muted: "#e5cfc0" },
  { id: "ink", name: "잉크 블랙", top: "#4b505a", bottom: "#252933", ink: "#f2f4fa", muted: "#b9c1d1" },
] as const;
export function walletColor(value: unknown) { return WALLET_COLORS.find(c => c.id === value) || WALLET_COLORS[0]; }
