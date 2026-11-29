export const PROFILE_IMAGE_PENDING_MS = 240000;
export const PROFILE_IMAGE_MODEL = "gpt-image-2.5-flare";
export class ProfileImageError extends Error {
  constructor(public code: string, message: string, public status = 502) { super(message); }
}
export async function generateProfileImage(prompt: string): Promise<{ image: string; model: string }> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new ProfileImageError("missing_key", "이미지 생성 연결을 준비하지 못했어.", 503);
  const model = process.env.OPENAI_IMAGE_MODEL || PROFILE_IMAGE_MODEL;
  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(145000),
      body: JSON.stringify({ model, n: 1, size: "1024x1024", quality: "medium", output_format: "jpeg", output_compression: 65,
        prompt: `Create a beautiful finished profile picture for WAGIE, a friendly chat app. Follow the user's subject and aesthetic closely. If no style is specified, use a premium adorable soft 3D jelly/clay illustration with expressive eyes, polished soft lighting and harmonious pastel colors. One clear central subject. Keep the face and important accessories comfortably inside the central 75% so a circular profile crop looks good. Square composition, clean thoughtfully designed background, professional illustration quality. No interface, no watermark, no lettering unless explicitly requested. User's request: ${prompt}` }),
    });
  } catch { throw new ProfileImageError("network", "이미지 생성 연결이 끊겼거나 시간이 오래 걸렸어."); }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const code = String(data?.error?.code || "provider_error");
    if (["insufficient_quota", "credit_balance_exhausted", "billing_hard_limit_reached", "billing_not_active"].includes(code)) throw new ProfileImageError(code, "OpenAI 이미지 생성 크레딧이 부족해. 관리자가 API 결제 설정을 확인해야 해.", 503);
    if (response.status === 401 || response.status === 403) throw new ProfileImageError(code, "이미지 생성 키 또는 모델 이용 권한을 확인해야 해.", 503);
    if (response.status === 429) throw new ProfileImageError(code, "이미지 생성 요청이 몰렸어. 잠시 후 다시 시도해 줘.", 429);
    if (["content_policy_violation", "moderation_blocked"].includes(code)) throw new ProfileImageError(code, "이 내용으로는 이미지를 만들 수 없어. 설명을 조금 바꿔 줘.", 400);
    throw new ProfileImageError(code, "이미지 생성 서버가 응답하지 못했어. 잠시 후 다시 시도해 줘.");
  }
  const base64 = data?.data?.[0]?.b64_json;
  if (typeof base64 !== "string" || !/^[A-Za-z0-9+/]+=*$/.test(base64) || base64.length > 800000) throw new ProfileImageError("invalid_image", "생성된 사진을 저장하지 못했어. 다시 시도해 줘.");
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length < 32 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new ProfileImageError("invalid_image", "생성된 사진 형식을 확인하지 못했어.");
  return { image: `data:image/jpeg;base64,${base64}`, model };
}
