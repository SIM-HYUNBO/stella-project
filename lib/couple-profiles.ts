export const COUPLE_PROFILE_PRICE = 30;
export const COUPLE_DESIGNS = [
  { id: "duck", name: "오리의 약속", background: "#e5f4ff", body: "#ffdf72", accent: "#ffab85" },
  { id: "rabbit", name: "딸기 토끼", background: "#fff0f5", body: "#f9bdcf", accent: "#da7b9b" },
  { id: "bear", name: "포근한 곰", background: "#fff3df", body: "#e7bd93", accent: "#c08b71" },
  { id: "night", name: "달빛 오리", background: "#dfe6ff", body: "#b4c6f5", accent: "#8c87cd" },
] as const;
export type CoupleProfile = { id: string; fromUid: string; toUid: string; fromName: string; toName: string; theme: string; status: "pending" | "accepted" | "declined" | "cancelled"; createdAt: number };
// Both crops come from the same scene. The heart and ribbon meet at its midpoint.
export function coupleProfileImage(theme: string, side: "left" | "right") {
  const d = COUPLE_DESIGNS.find(item => item.id === theme) || COUPLE_DESIGNS[0];
  const animal = (x: number, mirror: boolean) => {
    const ears = theme === "rabbit" ? `<ellipse cx="${x-52}" cy="164" rx="27" ry="79" fill="${d.body}"/><ellipse cx="${x+52}" cy="164" rx="27" ry="79" fill="${d.body}"/>` : theme === "bear" ? `<circle cx="${x-89}" cy="208" r="39" fill="${d.body}"/><circle cx="${x+89}" cy="208" r="39" fill="${d.body}"/>` : `<path d="M${x-15} 205q-35-58 0-56 30 4 35 56" fill="${d.body}"/>`;
    return `${ears}<ellipse cx="${x}" cy="403" rx="96" ry="74" fill="${d.body}"/><circle cx="${x}" cy="296" r="119" fill="${d.body}"/><ellipse cx="${x-40}" cy="238" rx="37" ry="13" fill="white" opacity=".35" transform="rotate(-25 ${x-40} 238)"/><g fill="#423c4c"><circle cx="${x-39+(mirror?-5:5)}" cy="285" r="12"/><circle cx="${x+39+(mirror?-5:5)}" cy="285" r="12"/></g><g fill="white"><circle cx="${x-42+(mirror?-5:5)}" cy="281" r="4"/><circle cx="${x+36+(mirror?-5:5)}" cy="281" r="4"/></g><ellipse cx="${x-74}" cy="321" rx="23" ry="12" fill="${d.accent}" opacity=".65"/><ellipse cx="${x+74}" cy="321" rx="23" ry="12" fill="${d.accent}" opacity=".65"/>${theme === "duck" || theme === "night" ? `<rect x="${x-35}" y="317" width="70" height="35" rx="17" fill="#f2a44a"/>` : `<path d="M${x-10} 317q10-9 20 0l-10 10Z" fill="#80596c"/><path d="M${x-22} 337q12 14 22-4 10 18 22 4" fill="none" stroke="#80596c" stroke-width="5" stroke-linecap="round"/>`}`;
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="${side === "left" ? 0 : 512} 0 512 512"><rect width="1024" height="512" fill="${d.background}"/><g fill="white" opacity=".65"><circle cx="115" cy="118" r="35"/><circle cx="912" cy="120" r="35"/><circle cx="430" cy="75" r="12"/><circle cx="595" cy="75" r="12"/></g><path d="M0 435Q256 350 512 405T1024 435" fill="none" stroke="white" stroke-width="25" opacity=".6"/>${animal(272,false)}${animal(752,true)}<path d="M512 367C380 285 442 231 480 256L512 284 544 256C582 231 644 285 512 367Z" fill="${d.accent}" stroke="white" stroke-width="6"/><path d="M487 275q-20-12-23 10" fill="none" stroke="white" stroke-width="7" stroke-linecap="round" opacity=".7"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
