import getAdmin from "@/lib/firebaseAdmin";

let config: { clientId: string; expires: number } | undefined;
export async function googleClientId() {
  if (config && config.expires > Date.now()) return config.clientId;
  const admin = getAdmin();
  const credential = admin?.app().options.credential;
  if (!credential) throw Error("로그인 서버 설정을 확인해 주세요.");
  const token = await credential.getAccessToken();
  const response = await fetch("https://identitytoolkit.googleapis.com/admin/v2/projects/wagchat-e17ae/defaultSupportedIdpConfigs/google.com", {
    headers: { Authorization: `Bearer ${token.access_token}` }, cache: "no-store", signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("구글 로그인 설정을 불러오지 못했어요.");
  const data = await response.json();
  if (!data.enabled || typeof data.clientId !== "string") throw Error("구글 로그인이 준비되지 않았어요.");
  config = { clientId: data.clientId, expires: Date.now() + 300000 };
  return config.clientId;
}

export async function verifiedGoogleIdentity(accessToken: string) {
  const clientId = await googleClientId();
  const infoResponse = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!infoResponse.ok) throw Error("구글 인증이 만료됐어요. 다시 시도해 주세요.");
  const info = await infoResponse.json();
  if (info.aud !== clientId || Number(info.expires_in) <= 0) throw Error("구글 인증을 확인하지 못했어요.");
  const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store", signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("구글 계정을 확인하지 못했어요.");
  const identity = await response.json();
  if (typeof identity.sub !== "string" || typeof identity.email !== "string" || identity.email_verified !== true) throw Error("인증된 구글 이메일이 필요해요.");
  return { sub: identity.sub as string, email: identity.email as string };
}
