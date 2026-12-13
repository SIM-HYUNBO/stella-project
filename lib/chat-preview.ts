import { messageTimestamp } from "./dm-query";

type PreviewMessage = { type?: string; content?: unknown; spoiler?: boolean };

export function chatPreview(message?: PreviewMessage): string {
  if (!message) return "";
  if (message.spoiler) return "스포일러 메시지";
  switch (message.type) {
    case "image": return "사진";
    case "sticker": return "이모티콘";
    case "audio": return "음성 메시지";
    case "appointment": return "약속";
    case "bundle": return "전달된 메시지";
    default: return typeof message.content === "string" ? message.content.trim() : "";
  }
}

export function latestChatMessage<T extends { id: string; data: () => { createdAt?: unknown } }>(documents: T[]): T | undefined {
  const pendingTime = Date.now();
  let latest: T | undefined;
  let latestTime = -Infinity;
  for (const doc of documents) {
    const time = messageTimestamp(doc.data().createdAt, pendingTime);
    if (!latest || time > latestTime || (time === latestTime && doc.id > latest.id)) {
      latest = doc;
      latestTime = time;
    }
  }
  return latest;
}

export type ChatListPreview = { preview: string; time?: number };

export function describeChatListMessage(message?: PreviewMessage & { createdAt?: unknown }): ChatListPreview {
  return { preview: chatPreview(message), time: message ? messageTimestamp(message.createdAt, NaN) : undefined };
}

export function compareLatestChatTimes(a?: number, b?: number): number {
  const first = a !== undefined && Number.isFinite(a) ? a : -Infinity;
  const second = b !== undefined && Number.isFinite(b) ? b : -Infinity;
  if (first === second) return 0;
  return first > second ? -1 : 1;
}
