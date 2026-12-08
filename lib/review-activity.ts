import { ACTIVITY_WINDOW_MS } from "./admin-activity";

export const REVIEW_MONITOR_DOC = "_reviewMonitor";
export const REVIEW_MONITOR_HEADER = "X-Wagie-Review-Monitor";
export const REVIEW_POLL_MS = 5_000;
export const REVIEW_HEARTBEAT_MS = 20_000;
export const REVIEW_MAX_ACTIONS = 160;

export const REVIEW_ACTION_LABELS = {
  signIn: "와기 로그인",
  foreground: "와기 화면으로 돌아옴",
  directOpen: "1:1 대화방 열기",
  groupOpen: "단체 대화방 열기",
  meetingOpen: "회의방 열기",
  directChat: "1:1 채팅 전송",
  groupChat: "단체 채팅 전송",
  meetingChat: "회의방 채팅 전송",
  aiChat: "와기 AI 요청",
  studyAI: "학습용 AI 요청",
  voiceAI: "음성 AI 요청",
  voiceOpen: "음성 대화 열기",
  voiceClose: "음성 대화 닫기",
  voiceListening: "음성 인식 시작",
  voicePlayback: "AI 음성 재생 시작",
  voiceError: "음성 대화 오류",
  pointsBuy: "P 아이템 구매",
  pointsEquip: "P 아이템 적용",
  pointsGift: "P 선물",
  pointsImage: "AI 프로필 이미지 만들기",
  coupleProfile: "커플 프로필 이용",
  appointment: "약속 요청·변경",
  profileEdit: "프로필 수정",
  deleteOpen: "계정 삭제 창 열기",
} as const;
export const REVIEW_STATUS_LABELS = {
  started: "시작",
  completed: "완료",
  received: "응답 연결",
  denied: "권한·이용 조건 확인 필요",
  limited: "요청 한도",
  failed: "오류",
  cancelled: "취소",
} as const;

export type ReviewAction = keyof typeof REVIEW_ACTION_LABELS;
export type ReviewStatus = keyof typeof REVIEW_STATUS_LABELS;
export type ReviewActionEvent = { action: ReviewAction; status: ReviewStatus; at: number; durationMs?: number };

const pointActions = { buy: "pointsBuy", equip: "pointsEquip", gift: "pointsGift", generate: "pointsImage" } as const;

export function reviewActionForRequest(path: string, method: string, body?: unknown): ReviewAction | null {
  if (method.toUpperCase() !== "POST") return null;
  if (path === "/api/appointments") return "appointment";
  if (path === "/api/points/couple") return "coupleProfile";
  if (path === "/api/ai-chat") return "aiChat";
  if (path !== "/api/ai" && path !== "/api/points") return null;
  let data;
  try { data = typeof body === "string" ? JSON.parse(body) : null; } catch { return null; }
  if (path === "/api/ai") {
    if (data?.mode === "study") return "studyAI";
    return data?.mode === "voice" ? "voiceAI" : "aiChat";
  }
  const action = data?.action;
  return typeof action === "string" && Object.hasOwn(pointActions, action) ? pointActions[action as keyof typeof pointActions] : null;
}

export function parseReviewAction(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const { action, status, durationMs } = input as Partial<ReviewActionEvent>;
  if (typeof action !== "string" || !Object.hasOwn(REVIEW_ACTION_LABELS, action) ||
      typeof status !== "string" || !Object.hasOwn(REVIEW_STATUS_LABELS, status)) return null;
  return {
    action, status,
    ...(typeof durationMs === "number" && Number.isInteger(durationMs) && durationMs >= 0 && durationMs <= 600_000 && { durationMs }),
  };
}

export function recentReviewActions(values: unknown, now: number, selectedAt: number): ReviewActionEvent[] {
  if (!Array.isArray(values)) return [];
  return values.flatMap(event => {
    const entry = parseReviewAction(event);
    const at = event?.at;
    return entry && Number.isFinite(at) && at >= Math.max(selectedAt, now - ACTIVITY_WINDOW_MS) && at <= now
      ? [{ ...entry, at: at as number }] : [];
  }).slice(-REVIEW_MAX_ACTIONS);
}
