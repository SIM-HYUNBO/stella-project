import type { firestore, messaging } from "firebase-admin";

// Keep browser and native registrations separate so opening one never replaces the other.
export async function sendUserPush(db: firestore.Firestore, sender: messaging.Messaging, nickname: string, payload: Omit<messaging.TokenMessage, "token">) {
  const ref = db.collection("fcm_tokens").doc(nickname);
  const stored = (await ref.get()).data();
  const devices = Object.entries(stored?.devices || {}).flatMap(([id, device]) => {
    const token = (device as { token?: string })?.token;
    return typeof token === "string" && token ? [{ field: `devices.${id}`, token }] : [];
  });
  const targets = [...devices, ...["token", "androidToken"].flatMap(field => typeof stored?.[field] === "string" && stored[field] ? [{ field, token: stored[field] as string }] : [])];
  const unique = targets.filter((item, index) => targets.findIndex(other => other.token === item.token) === index);
  if (!unique.length) return "no_token";
  const results = await Promise.all(unique.map(async ({ token }) => {
    try {
      const message = { ...payload, token, android: { ...payload.android, priority: "high" as const, notification: { ...payload.android?.notification, channelId: "wagie_messages_v1", sound: "alert1", defaultSound: false, icon: "ic_notification" } } };
      try { await sender.send(message); }
      catch (error) {
        if (!["messaging/server-unavailable", "messaging/internal-error"].includes((error as { code?: string }).code || "")) throw error;
        await new Promise(resolve => setTimeout(resolve, 500));
        await sender.send(message);
      }
      return true;
    } catch (e: any) {
      if (["messaging/registration-token-not-registered", "messaging/invalid-registration-token"].includes(e?.code)) {
        await db.runTransaction(async tx => {
          const current = (await tx.get(ref)).data();
          if (!current) return;
          for (const { field } of targets.filter(target => target.token === token)) {
            if (field.startsWith("devices.")) {
              const id = field.slice(8);
              if (current.devices?.[id]?.token === token) delete current.devices[id];
            } else if (current[field] === token) delete current[field];
          }
          tx.set(ref, current);
        });
      }
      return false;
    }
  }));
  return results.some(Boolean) ? "sent" : "send_failed";
}
