export const AI_CONSENT_HEADER = "X-Wagie-AI-Consent";
export type AIConsentScope = "conversation" | "image";
export const AI_CONSENT_VERSION = { conversation: "conversation-v1", image: "image-v1" } as const;

export function hasAIConsent(req: Request, scope: AIConsentScope) {
  return req.headers.get(AI_CONSENT_HEADER) === AI_CONSENT_VERSION[scope];
}
