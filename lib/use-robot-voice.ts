"use client";
import { useEffect, useRef, useState } from "react";
import { addDoc, collection, doc, onSnapshot, serverTimestamp } from "firebase/firestore";
import { db } from "@/app/firebase";
import { watchAuthState } from "@/app/authService";
import { apiFetch } from "@/lib/api-fetch";
import { readAIStream } from "@/lib/ai-stream";
import { mediaHistory } from "@/lib/ai-media";
import { useAIRateLimit } from "@/components/AIRateLimit";

export function useRobotVoice() {
  const [user, setUser] = useState<any>(null);
  const [robotName, setRobotName] = useState<string | null>(null);
  const { retryAt, requestError, clearRateLimit } = useAIRateLimit();
  const historyRef = useRef<{ role: string; content: string }[]>([]);
  const sessionId = useRef<string | null>(null);
  const sendingRef = useRef(false);

  useEffect(() => watchAuthState(setUser), []);
  useEffect(() => {
    if (!user) { setRobotName(null); return; }
    return onSnapshot(doc(db, "robotSettings", user.uid), snap => setRobotName(snap.data()?.name || null), () => {});
  }, [user]);

  const send = async (text: string, onChunk: (text: string) => void = () => {}, signal?: AbortSignal): Promise<string> => {
    if (!user) throw new Error("로그인 후 이용할 수 있어.");
    if (sendingRef.current) throw new Error("이전 요청을 처리하고 있어. 잠시 후 다시 말해 줘.");
    sendingRef.current = true;
    try {
      const id = sessionId.current ??= crypto.randomUUID();
      const messages = collection(db, "robotChats", user.uid, "messages");
      const history = mediaHistory([...historyRef.current, { role: "user", content: text }]);
      const save = (role: "user" | "assistant", content: string) =>
        addDoc(messages, { sessionId: id, role, content, createdAt: serverTimestamp() }).catch(() => {
          console.warn("와기 AI 음성 대화 내역을 저장하지 못했어.");
        });
      const savedQuestion = save("user", text);
      const res = await apiFetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history, robotName, mode: "voice" }), signal });
      if (!res.ok) throw await requestError(res);
      clearRateLimit();
      if (!res.body) throw new Error("empty response");
      const full = await readAIStream(res.body, onChunk);
      void savedQuestion.then(() => save("assistant", full));
      historyRef.current = [...historyRef.current, { role: "user", content: text }, { role: "assistant", content: full }].slice(-20);
      return full;
    } finally { sendingRef.current = false; }
  };

  return { user, robotName, retryAt, send };
}
