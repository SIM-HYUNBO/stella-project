const hiddenEvent = "wagie:hidden-chat-messages";

const hiddenKey = (root: string, scope: string) => `wagie-hidden-messages:${root}:${scope}`;

export function readHiddenChatMessages(root: string, scope: string): Set<string> {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(hiddenKey(root, scope)) || "[]");
    return new Set(Array.isArray(ids) ? ids.filter(id => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

export function writeHiddenChatMessages(root: string, scope: string, ids: Set<string>) {
  const key = hiddenKey(root, scope);
  localStorage.setItem(key, JSON.stringify(Array.from(ids)));
  window.dispatchEvent(new CustomEvent(hiddenEvent, { detail: key }));
}

export function watchHiddenChatMessages(root: string, scope: string, refresh: () => void) {
  const key = hiddenKey(root, scope);
  const onLocal = (event: Event) => { if ((event as CustomEvent<string>).detail === key) refresh(); };
  const onStorage = (event: StorageEvent) => { if (event.key === key || event.key === null) refresh(); };
  window.addEventListener(hiddenEvent, onLocal);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(hiddenEvent, onLocal);
    window.removeEventListener("storage", onStorage);
  };
}
