export const ACTIVITY_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAX_SCREEN_EVENTS = 100;
export const SCREEN_LABELS = {
  home: "홈", avatar: "1:1 채팅", groupchat: "단체 채팅", meetingroom: "회의방",
  friendmenu: "친구 목록", fri: "친구 설정", calendar: "캘린더", robot: "와기 AI",
  "ai-chat": "AI 채팅", AItalk: "AI 친구", studyai: "학습용 AI", points: "P 상점",
  profile: "내 프로필", tools: "설정", upgrade: "멤버십 안내", "my-room": "내 방",
  events: "이벤트", diary: "다이어리", no: "알림 소리 설정", help: "도움말", k: "메모장",
} as const;

export type ActivityScreen = keyof typeof SCREEN_LABELS;
export type ScreenEvent = { screen: ActivityScreen; at: number };
export type ActivityEvent = { at: number; kind: "screen" | "chat" | "ai" | "study"; label: string };
export const ACTIVITY_PERIODS = { "1": 1, "6": 6, "24": 24 } as const;
export type ActivityPeriod = keyof typeof ACTIVITY_PERIODS;
export const ACTIVITY_SAMPLE_LIMIT = 40;
export const ACTIVITY_RECENT_MS = 15 * 60_000;

export type ActivityUser = {
  id: string;
  nickname: string;
  lastVisitAt: number;
  screenCount: number;
  lastScreen: ActivityScreen | null;
  chatCount: number | null;
  aiCount: number | null;
  studyCount: number | null;
};
export type ActivityDashboard = {
  asOf: number;
  totals: { visitors: number | null; recentVisitors: number | null };
  users: ActivityUser[];
  timeline: { at: number; screens: number; visitors: number }[];
  screens: { screen: ActivityScreen; count: number; users: number }[];
  feed: { id: string; nickname: string; screen: ActivityScreen; at: number }[];
};

export function isActivityScreen(value: unknown): value is ActivityScreen {
  return typeof value === "string" && Object.hasOwn(SCREEN_LABELS, value);
}

export function screenForPath(path: string): ActivityScreen | null {
  const first = path.split("/")[1];
  return isActivityScreen(first) ? first : null;
}

export function recentScreenEvents(values: unknown, now: number): ScreenEvent[] {
  if (!Array.isArray(values)) return [];
  return values.filter(event => isActivityScreen(event?.screen) &&
    Number.isFinite(event?.at) && event.at >= now - ACTIVITY_WINDOW_MS && event.at <= now)
    .slice(-MAX_SCREEN_EVENTS);
}

export function activityDashboardScreens(
  rows: { id: string; nickname: string; lastVisitAt: number; events: ScreenEvent[] }[],
  asOf: number,
  hours: number,
): Pick<ActivityDashboard, "timeline" | "screens" | "feed"> {
  const width = (hours === 24 ? 60 : hours === 6 ? 30 : 5) * 60_000;
  const start = asOf - hours * 60 * 60_000;
  const buckets = Array.from({ length: (asOf - start) / width }, (_, index) => ({
    at: start + index * width, screens: 0, visitors: new Set<string>(),
  }));
  const screenCounts = new Map<ActivityScreen, { count: number; users: Set<string> }>();
  const feed: ActivityDashboard["feed"] = [];
  const bucketFor = (at: number) => buckets[Math.min(buckets.length - 1, Math.floor((at - start) / width))];
  for (const row of rows) {
    if (row.lastVisitAt >= start && row.lastVisitAt <= asOf) bucketFor(row.lastVisitAt)?.visitors.add(row.id);
    for (const event of row.events) {
      if (event.at < start || event.at > asOf) continue;
      const bucket = bucketFor(event.at);
      bucket.screens++;
      bucket.visitors.add(row.id);
      const counts = screenCounts.get(event.screen) ?? { count: 0, users: new Set<string>() };
      counts.count++;
      counts.users.add(row.id);
      screenCounts.set(event.screen, counts);
      feed.push({ id: row.id, nickname: row.nickname, ...event });
    }
  }
  return {
    timeline: buckets.map(bucket => ({ at: bucket.at, screens: bucket.screens, visitors: bucket.visitors.size })),
    screens: Array.from(screenCounts, ([screen, values]) => ({ screen, count: values.count, users: values.users.size }))
      .sort((a, b) => b.count - a.count || b.users - a.users),
    feed: feed.sort((a, b) => b.at - a.at).slice(0, 12),
  };
}
