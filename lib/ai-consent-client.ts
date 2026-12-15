import { AI_CONSENT_VERSION, type AIConsentScope } from "./ai-consent";
import { auth } from "@/app/firebase";

const notices = {
  conversation: [
    "AI에 입력한 질문과 답변에 필요한 이전 대화, 보낸 첨부 자료, AI 이름이 답변·분석을 위해 OpenAI에 전송될 수 있어요. 일부 AI 기능은 Groq을 사용하며, 웹 검색 질의는 검색 제공업체에도 전달될 수 있어요.",
    "음성 대화를 시작하면 기기 또는 브라우저의 음성 인식 서비스가 마이크 음성을 처리해요. 인식된 문장이 AI 질문으로 전송돼요.",
    "날씨나 주변 장소를 물으면 입력한 지역명 또는 별도로 허용한 대략적 위치가 OpenAI 또는 날씨 제공업체 Open-Meteo에 전달될 수 있어요.",
  ],
  image: [
    "입력한 이미지 설명을 OpenAI에 전송해 프로필 이미지를 만들어요. 설명에 연락처나 다른 사람의 개인정보를 넣지 말아 주세요.",
  ],
};
const pending = new Map<string, Promise<boolean>>();
const allowed = new Set<string>();
const keyFor = (uid: string, scope: AIConsentScope) => `wagie.aiConsent.${uid}.${AI_CONSENT_VERSION[scope]}`;

export function clearAIConsent(uid: string) {
  for (const scope of ["conversation", "image"] as const) {
    const key = keyFor(uid, scope);
    allowed.delete(key);
    try { localStorage.removeItem(key); } catch {}
  }
}

export async function requireVoiceConsent() {
  const user = auth.currentUser;
  if (!user) throw Error("로그인이 필요해.");
  await requireAIConsent(user.uid, "conversation");
  if (auth.currentUser !== user) throw Error("로그인 계정이 바뀌었어요.");
}

export async function requireAIConsent(uid: string, scope: AIConsentScope, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const key = keyFor(uid, scope);
  if (allowed.has(key)) return;
  try { if (localStorage.getItem(key) === "accepted") return; } catch {}
  let result = pending.get(key);
  if (!result) {
    result = showConsent(scope).finally(() => pending.delete(key));
    pending.set(key, result);
  }
  const accepted = await result;
  signal?.throwIfAborted();
  if (!accepted) throw new Error("동의해야 AI 기능을 이용할 수 있어요.");
  allowed.add(key);
  try { localStorage.setItem(key, "accepted"); } catch {}
}

function showConsent(scope: AIConsentScope) {
  return new Promise<boolean>((resolve, reject) => {
    const dialog = document.createElement("dialog");
    dialog.className = "wagie-ai-consent";
    dialog.setAttribute("aria-label", "AI 데이터 공유 동의");
    const title = document.createElement("h2");
    title.textContent = "AI 데이터 공유 동의";
    dialog.append(title);
    for (const text of notices[scope]) {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      dialog.append(paragraph);
    }
    const details = document.createElement("a");
    details.href = "/privacy";
    details.target = "_blank";
    details.rel = "noopener noreferrer";
    details.textContent = "개인정보 처리방침";
    const form = document.createElement("form");
    form.method = "dialog";
    for (const [value, label] of [["decline", "동의하지 않기"], ["accept", "동의하고 계속"]]) {
      const button = document.createElement("button");
      button.type = "submit";
      button.value = value;
      button.textContent = label;
      if (value === "decline") button.autofocus = true;
      form.append(button);
    }
    dialog.append(details, form);
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "accept");
    }, { once: true });
    document.body.append(dialog);
    try { dialog.showModal(); }
    catch (error) { dialog.remove(); reject(error); }
  });
}
