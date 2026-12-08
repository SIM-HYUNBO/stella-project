export const LOGIN_ID_RULE = "영문 소문자로 시작하고, 영문·숫자·밑줄을 사용해 4~20자로 입력해 주세요.";
export const LOGIN_ID_PATTERN = "[a-zA-Z][a-zA-Z0-9_]{3,19}";

export function normalizeLoginId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim().toLowerCase();
  return /^[a-z][a-z0-9_]{3,19}$/.test(id) ? id : null;
}

export function normalizeSignupAddress(value: unknown): string | null {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string" || value.length > 200 || /[\x00-\x1f\x7f]/.test(value)) return null;
  return value.trim();
}
