export const REPORT_REASONS = ["욕설 및 비방", "괴롭힘 및 혐오", "스팸 및 광고", "부적절한 콘텐츠", "사칭 및 사기", "기타"] as const;
export const MODERATION_ACTIONS = { dismiss: "신고 기각", warn: "경고 보내기", suspend24: "24시간 이용 정지", suspend7: "7일 이용 정지", terminate: "강제 탈퇴" } as const;
export type ModerationAction = keyof typeof MODERATION_ACTIONS;
export function suspensionUntil(action: ModerationAction, now: number) {
  return action === "suspend24" ? now + 86_400_000 : action === "suspend7" ? now + 7 * 86_400_000 : null;
}
export function accountBlocked(data: { terminated?: boolean; suspendedUntil?: { toMillis(): number } } | undefined, now = Date.now()) {
  return data?.terminated === true || !!(data?.suspendedUntil && data.suspendedUntil.toMillis() > now);
}
