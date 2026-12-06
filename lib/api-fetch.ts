import { aiLiveLocation, isLocationQuestion, requestsLocationOff } from "./ai-live-location";
import { weatherLocationForQuestion } from "./ai-weather-client";
import { auth } from "@/app/firebase";

export async function apiFetch(url: string, options: RequestInit = {}) {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) throw Error("로그인이 필요해. 다시 로그인해 줘.");
  if (url === "/api/ai" && typeof options.body === "string") {
    try {
      const body = JSON.parse(options.body);
      const latest = Array.isArray(body.messages) ? [...body.messages].reverse().find(m => m?.role === "user") : null;
      if (body.mode !== "profile" && latest && !latest.media && typeof latest.content === "string") {
        if (requestsLocationOff(latest.content)) {
          aiLiveLocation.disable();
          options = { ...options, body: JSON.stringify({ ...body, currentLocation: {status:"disabled"} }) };
        } else {
        const location = await weatherLocationForQuestion(latest.content);
        const currentLocation = aiLiveLocation.current() || (isLocationQuestion(latest.content) ? await aiLiveLocation.request() : undefined);
        if (location || currentLocation) options = { ...options, body: JSON.stringify({ ...body, ...(location ? { weatherLocation: location } : {}), ...(currentLocation ? { currentLocation } : {}) }) };
        }
      }
    } catch { /* Invalid bodies are validated by the API. */ }
  }
  const headers = new Headers(options.headers);
  // Refresh administrator claims after operator permissions have changed.
  const refreshClaims = url.startsWith("/api/admin/reports") && (!options.method || options.method.toUpperCase() === "GET");
  headers.set("Authorization", `Bearer ${await user.getIdToken(refreshClaims)}`);
  return fetch(url, { ...options, headers });
}

export function playSendSound() {
  if (localStorage.getItem("soundEnabled") === "false") return;
  new Audio("/sounds/alert1.mp3").play().catch(() => {});
}
