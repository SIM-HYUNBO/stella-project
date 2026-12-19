"use client";
import InterfaceText from "@/components/InterfaceText";
import { TriangleAlert as UiTriangleAlert } from "lucide-react";


import AIWeatherCard from "@/components/AIWeatherCard";
import { parseWeatherCard, type WeatherCardData } from "@/lib/ai-weather";
import AILocationStatus from "@/components/AILocationStatus";
import { matchAppNavigation } from "@/lib/app-navigation";
import { navigateBack } from "@/lib/back-navigation";
import AIVoiceConversation from "@/components/AIVoiceConversation";
import AIAssistantActions from "@/components/AIAssistantActions";
import { aiRetryContext } from "@/lib/ai-retry-context";
import { runTransaction } from "firebase/firestore";
import AIRateLimit, { useAIRateLimit } from "@/components/AIRateLimit";
import { apiFetch } from "@/lib/api-fetch";
import { requireAIConsent, requireVoiceConsent } from "@/lib/ai-consent-client";
import AIMembershipGate from "@/components/AIMembershipGate";
import { buildConversations, conversationDay } from "@/lib/ai-conversations";
import theme from "./robot-theme.module.css";

import { readAIStream } from "@/lib/ai-stream";
import { splitAIEmotion } from "@/lib/ai-emotion";
import AIResponse from "@/components/AIResponse";
import AIMessageNavigator, { aiMessageAnchor } from "@/components/AIMessageNavigator";
import ChatScrollButton from "@/components/ChatScrollButton";
import AIAssistantPortrait from "@/components/AIAssistantPortrait";
import AIThinking from "@/components/AIThinking";
import AIMediaPicker, { AIMediaPreview } from "@/components/AIMediaPicker";
import { AIMedia, mediaHistory } from "@/lib/ai-media";
import AIUserMessage from "@/components/AIUserMessage";
import RobotWelcomeArt from "@/components/RobotWelcomeArt";
import { useEffect, useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/app/firebase";
import { watchAuthState } from "../authService";
import {
  writeBatch, collection, addDoc, query, orderBy, onSnapshot,
  serverTimestamp, deleteDoc, doc, setDoc, updateDoc,
} from "firebase/firestore";

type ChatMessage = { emotion?: string | null; weather?: WeatherCardData | null; feedback?: "like" | "dislike" | null; id: string; role: "user" | "assistant"; content: string; createdAt: any; sessionId?: string; media?: AIMedia; };

function EmotionLabel({ emotion }: { emotion?: string | null }) {
  if (!emotion) return null;
  return (
    <p className="mb-2 block w-fit max-w-full rounded-full bg-violet-50/60 px-2 py-0.5 text-[11px] leading-4 text-violet-700 dark:bg-violet-300/10 dark:text-violet-200">
      <span className="mr-1 font-medium">AEI 감정 추정</span>{emotion}
    </p>
  );
}

const accent = { from: "#38bdf8", to: "#2797d4", shadow: "rgba(56,189,248,0.22)", ring: "#bae6fd" };

function friendlyError(msg: string): string {
  if (msg.includes("데이터베이스") && msg.includes("한도")) return msg;
  if (msg.startsWith("AI 요청 오류")) return msg;
  if (msg.includes("멤버십") || msg.includes("로그인") || msg.includes("잠시 후") || msg.includes("너무 많") || msg.includes("요청이 너무 빨라")) return msg;
  if (msg.includes("Invalid messages")) return "대화가 너무 길거나 첨부 형식에 문제가 있어. 새 채팅에서 다시 말해 줘.";
  if (msg.includes("resource-exhausted")) return "지금 대화 저장 요청이 많아. 잠시 후 다시 말해 줘.";
  if (msg.includes("unavailable")) return "대화 저장 서버에 연결하지 못했어. 인터넷 연결을 확인해 줘.";
  const m = msg.toLowerCase();
  if (m.includes("model_not_found") || m.includes("model") && m.includes("not")) return "AI 모델 연결을 확인해야 해. 잠시 후 다시 시도해 줘.";
  if (m.includes("permission") || m.includes("insufficient")) return "대화를 저장할 권한이 없어. 다시 로그인해 줘.";
  if (m.includes("empty response")) return "답변이 비어 있었어. 한 번 더 보내 줄래?";
  if (m.includes("rate limit") || m.includes("tpd") || m.includes("tokens per day") || m.includes("try again in")) {
    const wait = msg.match(/try again in ([^.]+(?:\.\d+)?s?)/i)?.[1];
    const minutes = Number(wait?.match(/(\d+)m/)?.[1] || 0);
    const seconds = Number(wait?.match(/([\d.]+)s/)?.[1] || 0);
    const hours = Number(wait?.match(/(\d+)h/)?.[1] || 0);
    const totalMinutes = Math.ceil((hours * 3600 + minutes * 60 + seconds) / 60);
    return totalMinutes > 0
      ? `지금 AI 요청이 한도에 걸렸어. 약 ${totalMinutes}분 후에 다시 보내 줘.`
      : "지금 AI 요청이 한도에 걸렸어. 잠시 후 다시 보내 줘.";
  }
  if (m.includes("failed to fetch") || m.includes("networkerror") || m.includes("network")) {
    return "인터넷 연결을 확인해봐 📶";
  }
  if (m.includes("서버 오류") || m.includes("500") || m.includes("server")) {
    return "AI 서버가 잠시 불안정해. 다시 해봐 🔄";
  }
  if (m.includes("401") || m.includes("403") || m.includes("unauthorized") || m.includes("missing")) {
    return "AI 연결 설정에 문제가 있어. 잠시 후 다시 해봐 🔧";
  }
  return "AI가 잠시 응답을 못 했어. 다시 해봐 🔄";
}

export default function RobotPageEntry() {
  return <AIMembershipGate><RobotPage /></AIMembershipGate>;
}

function RobotPage() {
  const { retryAt, requestError, clearRateLimit } = useAIRateLimit();
  const [pendingMedia, setPendingMedia] = useState<AIMedia | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [allMessages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [historyReady, setHistoryReady] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const historyDialog = useRef<HTMLDialogElement>(null);
  const responseWeather = useRef<WeatherCardData | null>(null);
  const responseEmotion = useRef<string | null>(null);
  const [streamingEmotion, setStreamingEmotion] = useState<string | null>(null);
  const readWeatherResponse = async (body: ReadableStream<Uint8Array>, onChunk: (text: string) => void, aei: boolean, preview = true) => {
    responseWeather.current = null;
    responseEmotion.current = null;
    const raw = await readAIStream(body, text => {
      if (!aei) { onChunk(text); return; }
      const { answer, emotion } = splitAIEmotion(text);
      if (preview) setStreamingEmotion(emotion);
      onChunk(answer);
    }, value => { responseWeather.current = parseWeatherCard(value); });
    if (!aei) return raw;
    const { answer, emotion } = splitAIEmotion(raw, true);
    if (!answer.trim()) throw new Error("empty response");
    responseEmotion.current = emotion;
    return answer;
  };
  const sendingRef = useRef(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [conversationTitles, setConversationTitles] = useState<Record<string, string>>({});
  const [renamingChat, setRenamingChat] = useState<string | null>(null);
  const [chatTitle, setChatTitle] = useState("");
  const [titleSaving, setTitleSaving] = useState(false);
  const [titleError, setTitleError] = useState("");
  const titleSavingRef = useRef(false);
  const [historyNow, setHistoryNow] = useState(() => new Date());
  useEffect(() => { const timer = window.setInterval(() => setHistoryNow(new Date()), 60000); return () => window.clearInterval(timer); }, []);
  const messages = useMemo(() => allMessages.filter(m => (m.sessionId || "legacy") === sessionId), [allMessages, sessionId]);
  const conversations = useMemo(() => buildConversations(allMessages, conversationTitles), [allMessages, conversationTitles]);
  useEffect(() => {
    const dialog = historyDialog.current;
    if (!dialog) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (showHistory && !dialog.open) dialog.showModal();
    if (!dialog.open) return;
    dialog.dataset.closing = String(!showHistory);
    if (reduceMotion) { if (!showHistory) dialog.close(); return; }
    const animation = dialog.animate(
      showHistory
        ? [{ transform: "translateX(-100%)", opacity: 0.5 }, { transform: "translateX(0)", opacity: 1 }]
        : [{ transform: "translateX(0)", opacity: 1 }, { transform: "translateX(-100%)", opacity: 0.5 }],
      { duration: showHistory ? 360 : 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
    );
    let active = true;
    animation.finished.then(() => { if (active && !showHistory) dialog.close(); }).catch(() => {});
    return () => { active = false; animation.cancel(); };
  }, [showHistory]);
  const openConversation = (id: string | null) => {
    if (sendingRef.current || mediaBusy) return;
    setSessionId(id); setPendingMedia(null); setInput(""); setErrorMsg(null); setStreamingText(""); setShowHistory(false);
  };
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [robotName, setRobotName] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [namingStep, setNamingStep] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [editInput, setEditInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [textRequest, setTextRequest] = useState<AbortController | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const [awayFromBottom, setAwayFromBottom] = useState(false);
  const pauseAutoScroll = useRef(false);
  const goToLatest = () => {
    pauseAutoScroll.current = false;
    bottomRef.current?.scrollIntoView({
      block: "end",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };
  const jumpToMessage = (id: string) => {
    const message = document.getElementById(aiMessageAnchor(id));
    if (!message) return;
    pauseAutoScroll.current = true;
    message.focus({ preventScroll: true });
    message.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => { return watchAuthState(setUser); }, []);

  useEffect(() => {
    setConversationTitles({}); setRenamingChat(null); setTitleError("");
    if (!user) return;
    return onSnapshot(doc(db, "robotSettings", user.uid), (snap) => {
      if (snap.exists() && snap.data().name) setRobotName(snap.data().name);
      else setNamingStep(true);
      const saved = snap.data()?.conversationTitles;
      setConversationTitles(saved && typeof saved === "object" ? Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, string] => typeof entry[1] === "string")) : {});
    }, () => setErrorMsg("AI 설정을 불러오지 못했어. 연결을 확인해 줘."));
  }, [user]);

  const saveChatTitle = async () => {
    if (!user || !renamingChat || !chatTitle.trim() || titleSavingRef.current) return;
    titleSavingRef.current = true; setTitleSaving(true); setTitleError("");
    try {
      await setDoc(doc(db, "robotSettings", user.uid), { conversationTitles: { [renamingChat]: chatTitle.trim().slice(0, 60) } }, { merge: true });
      setRenamingChat(null);
    } catch { setTitleError("제목을 저장하지 못했어. 다시 눌러 줘."); }
    finally { titleSavingRef.current = false; setTitleSaving(false); }
  };

  useEffect(() => {
    setMessages([]); setSessionId(null); setHistoryReady(false); setHistoryError(false);
    if (!user) return;
    const q = query(collection(db, "robotChats", user.uid, "messages"), orderBy("createdAt", "asc"));
    return onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() } as ChatMessage)));
      setHistoryReady(true); setHistoryError(false);
    }, () => { setHistoryError(true); setHistoryReady(false); });
  }, [user]);

  useEffect(() => { pauseAutoScroll.current = false; }, [sessionId]);
  useEffect(() => {
    const bottom = bottomRef.current;
    setAwayFromBottom(false);
    if (!bottom?.parentElement) return;
    const observer = new IntersectionObserver(([entry]) => {
      setAwayFromBottom(!entry.isIntersecting);
    }, { root: bottom.parentElement, rootMargin: "0px 0px 48px 0px" });
    observer.observe(bottom);
    return () => observer.disconnect();
  }, [user, namingStep, sessionId]);
  useEffect(() => {
    if (!pauseAutoScroll.current) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText]);

  const saveName = async (name: string) => {
    if (!name.trim() || !user || savingName) return;
    setSavingName(true); setNameError("");
    try {
      await setDoc(doc(db, "robotSettings", user.uid), { name: name.trim().slice(0, 12) }, { merge: true });
      setRobotName(name.trim().slice(0, 12)); setNamingStep(false);
    } catch { setNameError("이름을 저장하지 못했어. 연결을 확인하고 다시 눌러 줘."); }
    finally { setSavingName(false); }
  };

  const updateName = async () => {
    if (!editInput.trim() || !user) return;
    await updateDoc(doc(db, "robotSettings", user.uid), { name: editInput.trim() });
    setRobotName(editInput.trim()); setEditingName(false);
  };

  const streamAI = async (msgs: any[], onChunk: (t: string) => void, voice = false, signal?: AbortSignal): Promise<string> => {
    const res = await apiFetch("/api/ai", {
      signal,
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: msgs, robotName, ...(voice ? { mode: "voice" } : { aei: true }) }),
    });
    if (!res.ok) throw await requestError(res);
      clearRateLimit();
    if (!res.body) throw new Error("empty response");
    return readWeatherResponse(res.body, onChunk, !voice);
  };

  const startVoice = async () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR || isListening) return;
    setIsListening(true);
    try {
      await requireVoiceConsent();
      const recognition = new SR();
      recognition.lang = "ko-KR";
      recognition.interimResults = false;
      recognition.onend = () => setIsListening(false);
      recognition.onerror = () => setIsListening(false);
      recognition.onresult = (e: any) => {
        const text = e.results[0][0].transcript;
        setInput((prev) => (prev ? prev + " " + text : text));
        inputRef.current?.focus();
      };
      recognition.start();
    } catch (error) {
      setIsListening(false);
      setErrorMsg(error instanceof Error ? error.message : "음성 입력을 시작하지 못했어.");
    }
  };

  const reviseMessage = async (id: string, text: string) => {
    if (!user || sendingRef.current) throw new Error("busy");
    const index = messages.findIndex(m => m.id === id && m.role === "user");
    if (index < 0 || messages.length - index > 500) throw new Error("Cannot update this history");
    sendingRef.current = true; setIsStreaming(true); setStreamingText(""); setStreamingEmotion(null); setErrorMsg(null);
    let saved = false;
    try {
      await requireAIConsent(user.uid, "conversation");
      const batch = writeBatch(db);
      batch.update(doc(db, "robotChats", user.uid, "messages", id), { content: text, edited: true });
      messages.slice(index + 1).forEach(m => batch.delete(doc(db, "robotChats", user.uid, "messages", m.id)));
      await batch.commit(); saved = true;
      const history = mediaHistory([...messages.slice(0, index), { ...messages[index], content: text }]);
      const full = await streamAI(history, setStreamingText);
      await addDoc(collection(db, "robotChats", user.uid, "messages"), { sessionId: sessionId || "legacy", role: "assistant", content: full, weather: responseWeather.current, emotion: responseEmotion.current, createdAt: serverTimestamp() });
    } catch (err: any) {
      if (!saved) throw err;
      setErrorMsg(friendlyError(err?.message || ""));
    } finally { sendingRef.current = false; setIsStreaming(false); setStreamingText(""); }
  };

  const retryAnswer = async (id: string) => {
    if (!user || sendingRef.current || mediaBusy) return;
    const context = aiRetryContext(messages, id);
    if (!context) { setErrorMsg("이 답변의 질문을 찾지 못했어."); return; }
    sendingRef.current = true;
    setIsStreaming(true); setRetryingId(id); setErrorMsg(null);
    try {
      const response = await apiFetch("/api/ai", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: mediaHistory(context.history), robotName, aei: true }),
      });
      if (!response.ok) throw await requestError(response);
      clearRateLimit();
      if (!response.body) throw new Error("empty response");
      const full = await readWeatherResponse(response.body, () => {}, true, false);
      await runTransaction(db, async transaction => {
        const target = doc(db, "robotChats", user.uid, "messages", id);
        const prompt = doc(db, "robotChats", user.uid, "messages", context.prompt.id);
        const current = await transaction.get(target);
        const question = await transaction.get(prompt);
        if (!current.exists() || !question.exists() || current.data().content !== context.target.content || question.data().content !== context.prompt.content) throw new Error("conversation changed");
        transaction.update(target, { content: full, weather: responseWeather.current, emotion: responseEmotion.current, feedback: null });
      });
    } catch (error: any) {
      setErrorMsg(error?.message === "conversation changed" ? "대화가 변경돼서 교체하지 않았어. 다시 눌러 줘." : friendlyError(error?.message || ""));
    } finally { sendingRef.current = false; setIsStreaming(false); setRetryingId(null); }
  };

  const send = async (voiceText?: string): Promise<string | undefined> => {
    if (voiceText && (!user || !historyReady)) throw new Error("대화를 불러오는 중이야. 잠시 후 다시 말해 줘.");
    if (voiceText && (sendingRef.current || mediaBusy)) throw new Error("이전 요청을 처리하고 있어. 잠시 후 다시 말해 줘.");
    if ((!(voiceText || input).trim() && !pendingMedia) || mediaBusy || !user || sendingRef.current || !historyReady) return;
    if (!(voiceText ? null : pendingMedia)) {
      const navigation = matchAppNavigation((voiceText || input).trim(), true);
      if (navigation.kind === "target") { if (!voiceText) setInput(""); setErrorMsg(null); router.push(navigation.page.href); return `${navigation.page.label} 페이지를 열게.`; }
      if (navigation.kind === "ambiguous") { const text = "한 번에 한 페이지씩 열어 줘. 어느 페이지로 갈까?"; setErrorMsg(text); return text; }
    }
    sendingRef.current = true;
    const request = voiceText ? null : new AbortController();
    if (request) setTextRequest(request);
    pauseAutoScroll.current = false;
    const targetSession = sessionId || crypto.randomUUID();
    setSessionId(targetSession);
    const attached = voiceText ? null : pendingMedia;
    const userText = (voiceText || input).trim() || (attached?.kind === "video" ? "이 동영상의 대표 장면을 설명해 줘." : "이 사진을 설명해 줘."); if (!voiceText) setInput(""); setErrorMsg(null);
    const history = mediaHistory([...messages, { role: "user", content: userText, ...(attached ? { media: attached } : {}) }]);
    setIsStreaming(true); setStreamingText(""); setStreamingEmotion(null);
    let userSaved = false;
    let stage = "AI 데이터 공유 동의";
    try {
      await requireAIConsent(user.uid, "conversation", request?.signal);
      stage = "질문 저장";
      await addDoc(collection(db, "robotChats", user.uid, "messages"), { sessionId: targetSession, role: "user", content: userText, ...(attached ? { media: attached } : {}), createdAt: serverTimestamp() });
      userSaved = true; if (!voiceText) setPendingMedia(null);
      if (request?.signal.aborted) return;
      stage = "답변 요청";
      const full = await streamAI(history, (t) => setStreamingText(t), !!voiceText, request?.signal);
      if (request?.signal.aborted) return;
      if (request) setTextRequest(null);
      stage = "답변 저장";
      await addDoc(collection(db, "robotChats", user.uid, "messages"), { sessionId: targetSession, role: "assistant", content: full, weather: responseWeather.current, ...(voiceText ? {} : { emotion: responseEmotion.current }), createdAt: serverTimestamp() });
      return full;
    } catch (err: any) {
      if (!userSaved && !voiceText) setInput(userText);
      if (request?.signal.aborted) return;
      const code = typeof err?.code === "string" ? err.code.replace(/[^a-zA-Z0-9/_-]/g, "").slice(0, 64) : "unknown";
      const message = `${friendlyError(err?.message || "")} (${stage} · ${code})`;
      setErrorMsg(message);
      if (voiceText) throw new Error(message);
    } finally { if (request) setTextRequest(null); sendingRef.current = false; setIsStreaming(false); setStreamingText(""); if (!voiceText) inputRef.current?.focus(); }
  };

  const clearHistory = async () => {
    if (!user || sendingRef.current || !sessionId || !confirm("이 대화만 삭제할까? 다른 대화는 그대로 남아.")) return;
    try {
      await Promise.all(messages.map(m => deleteDoc(doc(db, "robotChats", user.uid, "messages", m.id))));
      openConversation(null);
    } catch { setErrorMsg("대화를 삭제하지 못했어. 다시 시도해 줘."); }
  };

  if (!user) return (
    <div className="fixed inset-0 flex items-center justify-center text-gray-400 text-sm bg-gray-50">로그인이 필요해요.</div>
  );

  if (namingStep) return (
    <main className={`fixed inset-0 overflow-y-auto text-slate-800 ${theme.page}`}>
      <header className="flex items-center gap-3 px-5 py-5" style={{ paddingTop: "max(20px, env(safe-area-inset-top))" }}>
        <button aria-label="뒤로가기" onClick={() => navigateBack(router)} className="flex h-10 w-10 items-center justify-center rounded-full border border-white bg-white/70 text-slate-500 transition hover:bg-white">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m14 6-6 6 6 6" /></svg>
        </button>
        <span className="text-xs font-semibold tracking-[0.2em] text-slate-500">WAGIE AI</span>
      </header>
      <div className="mx-auto flex w-full max-w-md flex-col px-6 pb-10 pt-2 sm:pt-8">
        <RobotWelcomeArt color="#38bdf8" />
        <div className="mb-8 mt-2 text-center">
          <p className="mb-3 text-xs font-medium tracking-widest text-slate-400">처음 만나는 너에게</p>
          <h1 className="text-[30px] font-semibold leading-[1.35] tracking-tight">안녕.<br /><span className="relative isolate inline-block"><span aria-hidden="true" className="absolute -bottom-0.5 left-0 right-0 -z-10 h-2 rounded-full bg-amber-100 blur-[3px] shadow-[0_0_14px_rgba(253,230,138,0.65)]" />무슨 얘기부터 할까?</span></h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-500">그냥 심심해서 와도 좋아.<br />그 전에, 나를 뭐라고 부르고 싶어?</p>
        </div>
        <form onSubmit={e => { e.preventDefault(); void saveName(nameInput); }} className={`rounded-[28px] border bg-white/90 p-5 backdrop-blur-xl ${theme.nameCard}`}>
          <label htmlFor="robot-first-name" className="mb-3 block text-xs font-semibold text-slate-600">너만의 AI 이름</label>
          <div className="flex items-center rounded-2xl border border-slate-200/70 bg-white px-4 focus-within:ring-2" style={{ borderColor: nameInput ? accent.ring : undefined }}>
            <input id="robot-first-name" type="text" value={nameInput} onChange={e => setNameInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault(); }}
              placeholder="어떤 이름으로 부를까?" autoComplete="off" maxLength={12} disabled={savingName}
              className="min-w-0 flex-1 bg-transparent py-4 text-base text-slate-800 outline-none placeholder:text-slate-300" />
            <span className="ml-2 text-[10px] tabular-nums text-slate-400">{nameInput.length}/12</span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs"><span className="mr-1 text-slate-400">이런 이름은?</span>{["루미", "모모", "구름"].map(name => <button key={name} type="button" disabled={savingName} onClick={() => setNameInput(name)} className="rounded-full bg-slate-50 px-3 py-1.5 text-slate-500 transition hover:bg-slate-100">{name}</button>)}</div>
          {nameError && <p role="alert" className="mt-3 text-xs text-red-500">{nameError}</p>}
          <button type="submit" disabled={!nameInput.trim() || savingName} className="mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-sky-500 py-4 text-sm font-semibold text-white transition hover:bg-sky-600 active:scale-[0.98] disabled:opacity-30">
            {savingName ? "이름 기억하는 중…" : "우리, 이야기 시작할까?"}
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
          </button>
        </form>
        <p className="mt-5 text-center text-xs text-slate-400">이름은 나중에도 바꿀 수 있어.</p>
      </div>
    </main>
  );

  return (
    <div className={`fixed inset-0 flex flex-col ${theme.page}`}>

        <dialog ref={historyDialog} onCancel={event => { event.preventDefault(); setShowHistory(false); }} onClose={() => setShowHistory(false)} className={`m-0 h-dvh max-h-none w-[min(85vw,340px)] max-w-none border-0 p-5 shadow-2xl backdrop:bg-slate-900/25 ${theme.history}`}>
          <div className="mb-6 flex items-center justify-between"><h2 className="font-semibold text-slate-800">최근 채팅</h2><button aria-label="목록 닫기" onClick={() => setShowHistory(false)} className="h-10 w-10 text-slate-500">✕</button></div>
          <button disabled={isStreaming || mediaBusy || !historyReady} onClick={() => openConversation(null)} className={`mb-5 w-full rounded-2xl px-4 py-3 text-left text-sm font-medium disabled:opacity-40 ${theme.newChat}`}>＋ 새 채팅</button>
          {historyError ? <p role="alert" className="text-sm text-red-500">대화 목록을 불러오지 못했어. 페이지를 새로고침해 줘.</p> : !historyReady ? <p className="text-sm text-slate-400">대화를 불러오는 중…</p> : conversations.length === 0 ? <p className="text-sm text-slate-400">첫 이야기를 시작해 봐.</p> : (["오늘", "어제", "이전"] as const).map(day => {
            const chats = conversations.filter(chat => conversationDay(chat.time, historyNow) === day);
            return chats.length ? <section key={day} className="mb-5" aria-label={`${day} 대화`}>
              <h3 className="mb-2 px-3 text-[11px] font-semibold text-slate-400">{day}</h3>
              {chats.map(chat => <div key={chat.id} className={`mb-2 rounded-2xl ${chat.id === sessionId ? theme.selected : "bg-white"}`}>
                {renamingChat === chat.id ? <form className="p-3" onSubmit={e => { e.preventDefault(); void saveChatTitle(); }}>
                  <label htmlFor="conversation-title" className="mb-2 block text-xs text-slate-500">대화 제목</label>
                  <input id="conversation-title" autoFocus maxLength={60} value={chatTitle} disabled={titleSaving} onChange={e => setChatTitle(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault(); if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (!titleSavingRef.current) setRenamingChat(null); } }} className="w-full rounded-xl border border-sky-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-sky-100" />
                  {titleError && <p role="alert" className="mt-2 text-xs text-red-500">{titleError}</p>}
                  <div className="mt-2 flex justify-end gap-2"><button type="button" disabled={titleSaving} onClick={() => setRenamingChat(null)} className="rounded-lg px-3 py-2 text-xs text-slate-500">취소</button><button type="submit" disabled={titleSaving || !chatTitle.trim()} className="rounded-lg bg-sky-100 px-3 py-2 text-xs font-medium text-sky-700 disabled:opacity-40">{titleSaving ? "저장 중…" : "완료"}</button></div>
                </form> : <div className="flex items-center">
                  <button disabled={isStreaming || mediaBusy || !historyReady || titleSaving} onClick={() => openConversation(chat.id)} aria-current={chat.id === sessionId ? "page" : undefined} className="min-w-0 flex-1 rounded-2xl p-3 text-left transition hover:bg-sky-50 disabled:opacity-40">
                    <span className="block truncate text-sm font-medium text-slate-800">{chat.title}</span>
                    <span className="mt-1 block truncate text-xs text-slate-400">{chat.preview}</span>
                    {chat.time > 0 && <span className="mt-2 block text-[10px] text-slate-400">{new Date(chat.time).toLocaleDateString("ko-KR")}</span>}
                  </button>
                  <button aria-label={`${chat.title} 제목 수정`} disabled={titleSaving} onClick={() => { setRenamingChat(chat.id); setChatTitle(chat.title); setTitleError(""); }} className="mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-sky-50 hover:text-sky-600 disabled:opacity-40"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15v5Z" /></svg></button>
                </div>}
              </div>)}
            </section> : null;
          })}
        </dialog>
        {/* 헤더 */}
        <div className={`flex items-center justify-between shrink-0 px-4 py-3 backdrop-blur-xl border-b ${theme.header}`} style={{ boxShadow: "0 1px 12px rgba(56,189,248,0.04)", paddingTop: "calc(0.75rem + env(safe-area-inset-top))" }}>
          <div className="flex min-w-0 items-center gap-2">
            <button aria-label="최근 채팅 목록" onClick={() => setShowHistory(true)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 6h16M4 12h12M4 18h9" /></svg></button>
            <button aria-label="뒤로가기" onClick={() => navigateBack(router)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/60 text-gray-500 hover:bg-white/90 transition active:scale-90">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input autoFocus value={editInput} onChange={(e) => setEditInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") updateName(); if (e.key === "Escape") setEditingName(false); }}
                  maxLength={12} className="text-sm font-black text-gray-800 border-b-2 border-sky-300 outline-none w-24 bg-transparent"/>
                <button onClick={updateName} className="text-xs text-sky-500 font-bold">저장</button>
                <button onClick={() => setEditingName(false)} className="text-xs text-gray-300">✕</button>
              </div>
            ) : (
              <button onClick={() => { setEditInput(robotName || ""); setEditingName(true); }}
                className="font-black text-gray-800 text-[16px] hover:opacity-70 transition">
                {robotName}
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <AIVoiceConversation retryAt={retryAt} name={robotName || "AI"} disabled={isStreaming || mediaBusy || !historyReady || isListening} onSend={send} />

            <button aria-label="새 채팅" title="새 채팅" disabled={isStreaming || mediaBusy || !historyReady} onClick={() => openConversation(null)} className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 disabled:opacity-30"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5H5v14h14v-7M15 4l5 5M10 14l2-5 6-6 4 4-6 6-6 1Z" /></svg></button>
            <button disabled={isStreaming || !sessionId} onClick={clearHistory} className="text-[11px] text-gray-300 hover:text-red-400 transition px-2 py-1 rounded-xl hover:bg-red-50">지우기</button>
          </div>
        </div>
        

        {/* Soft yellow and sky-blue accents stay behind the conversation. */}
        <div className="relative flex min-h-0 flex-1 flex-col">
        <div className={`flex-1 min-h-0 overflow-y-auto flex flex-col gap-5 px-5 py-6 relative ${messages.some(message => message.role === "user") ? "pr-10" : ""} ${theme.surface}`}>
          {messages.length === 0 && !isStreaming && (
            <section className="relative m-auto w-full max-w-md px-5 py-6">
              <RobotWelcomeArt color="#38bdf8" compact />
              <p className="mt-4 text-center text-xs font-medium text-slate-500">나는 {robotName || "너의 AI"}야</p>
              <h1 className="mt-3 text-center text-[28px] font-semibold leading-snug tracking-tight text-slate-800">왔네, 안녕!<br /><span className="relative isolate inline-block"><span aria-hidden="true" className="absolute -bottom-0.5 left-0 right-0 -z-10 h-2 rounded-full bg-amber-100 blur-[3px] shadow-[0_0_14px_rgba(253,230,138,0.65)]" />오늘 너는 어땠어?</span></h1>
              <p className="mb-6 mt-3 text-center text-sm leading-relaxed text-slate-500">엄청 특별한 얘기 아니어도 돼.<br />아래에서 골라도, 네 얘기부터 해도 좋아.</p>
              <div className="space-y-2.5">
                {[
                  { title: "그냥 심심해서 왔어", sub: "엉뚱한 질문 하나로 시작해 볼까?", prompt: "그냥 심심해서 왔어. 뻔하지 않은 질문 하나 해 줘!" },
                  { title: "나 오늘 이런 일 있었잖아", sub: "좋았던 일도, 조금 짜증 난 일도", prompt: "나 오늘 있었던 일 얘기하고 싶어. 들어줄래?" },
                  { title: "말로 하기 좀 애매한데…", sub: "잘 정리해서 말하지 않아도 괜찮아", prompt: "뭐라고 설명해야 할지 모르겠는데, 질문 하나씩 해줄래?" },
                ].map(item => <button key={item.title} type="button" onClick={() => { setInput(item.prompt); inputRef.current?.focus(); }}
                  className={`group flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 text-left backdrop-blur-sm transition active:scale-[0.99] ${theme.suggestion}`}>
                  <span><span className="block text-sm font-medium text-slate-700">{item.title}</span><span className="mt-1 block text-xs text-slate-400">{item.sub}</span></span>
                  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-slate-300 transition group-hover:text-slate-600"><path d="m9 6 6 6-6 6" /></svg>
                </button>)}
              </div>
            </section>
          )}

          {messages.map(msg => (
            <div key={msg.id} id={msg.role === "user" ? aiMessageAnchor(msg.id) : undefined} tabIndex={msg.role === "user" ? -1 : undefined} className="relative mx-auto w-full max-w-2xl scroll-mt-5">
              {msg.role === "user" ? (
                <AIUserMessage tone="sunny" content={msg.content} media={msg.media} disabled={isStreaming || mediaBusy} onSave={text => reviseMessage(msg.id, text)} onDelete={async () => { await deleteDoc(doc(db, "robotChats", user.uid, "messages", msg.id)); }} />

              ) : (
                <article className="relative min-h-[84px] py-3 pl-[60px] text-[15px] leading-7 text-slate-800 sm:pl-[75px]">
                  <AIAssistantPortrait />
                  <p className={`mb-2 text-xs font-medium ${theme.answerName}`}>{robotName}</p>
                  <EmotionLabel emotion={msg.emotion} />
                  <div className="whitespace-pre-wrap break-words"><AIResponse text={msg.content} /></div>
                  {retryingId === msg.id && <p role="status" className="mt-2 animate-pulse text-xs text-sky-500">새 답변을 만들고 있어…</p>}
                  <AIWeatherCard value={msg.weather} />
                  <AIAssistantActions messageId={`robot:${msg.id}`} content={msg.content} feedback={msg.feedback} disabled={isStreaming || mediaBusy} onError={setErrorMsg} onRetry={() => retryAnswer(msg.id)} onFeedback={async feedback => { await updateDoc(doc(db, "robotChats", user.uid, "messages", msg.id), { feedback }); }} />
                  {!isStreaming && msg.id === messages.filter(message => message.role === "assistant").slice(-1)[0]?.id && <p className="mt-1 text-[11px] font-normal text-slate-400">AI의 답변은 정확하지 않을 수 있습니다</p>}
                </article>
              )}
            </div>
          ))}
          {isStreaming && !retryingId && (
            <article aria-busy="true" className="relative mx-auto min-h-[84px] w-full max-w-2xl py-3 pl-[60px] text-[15px] leading-7 text-slate-800 sm:pl-[75px]">
              <AIAssistantPortrait />
              <p className={`mb-2 text-xs font-medium ${theme.answerName}`}>{robotName}</p>
              <div className="whitespace-pre-wrap break-words">
                <EmotionLabel emotion={streamingEmotion} />
                {streamingText ? <><AIResponse text={streamingText} reveal /><span className="ml-1 inline-block h-4 w-0.5 bg-sky-400 align-middle animate-pulse motion-reduce:animate-none" /></> : <AIThinking />}
              </div>
            </article>
          )}
          <div ref={bottomRef} className="h-1 shrink-0"/>
        </div>
        <AIMessageNavigator key={sessionId} messages={messages} onJump={jumpToMessage} />
        {awayFromBottom && <ChatScrollButton count={0} onClick={goToLatest} color="#168fbe" />}
        </div>

        {/* 에러 메시지 */}
        <AIRateLimit retryAt={retryAt} />
      {errorMsg && (
          <div className="mx-4 mb-2 px-4 py-2.5 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-between shrink-0">
            <span className="text-xs text-red-600 leading-snug"><UiTriangleAlert aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /> <InterfaceText text={errorMsg} /></span>
            <button onClick={() => setErrorMsg(null)} className="ml-2 text-red-300 text-sm font-bold shrink-0">✕</button>
          </div>
        )}

        <div className="mx-auto w-full max-w-2xl px-4">{pendingMedia && <AIMediaPreview media={pendingMedia} onRemove={isStreaming ? undefined : () => setPendingMedia(null)} />}{mediaBusy && <p role="status" className="pb-2 text-xs text-slate-400">첨부를 준비하고 있어…</p>}</div>
        {/* 젤리 입력창 */}
        <div className="px-4 pb-5 pt-2.5 shrink-0">
          <AILocationStatus />
          <div className="wagie-ai-composer relative flex items-center gap-2.5 rounded-full px-5 py-3 transition-all overflow-visible"
            style={{
              background: "linear-gradient(120deg, rgba(255,252,235,0.94), rgba(255,255,255,0.92) 45%, rgba(239,249,255,0.94))",
              backdropFilter: "blur(32px)",
              WebkitBackdropFilter: "blur(32px)",
              border: `1.5px solid rgba(255,255,255,0.95)`,
              boxShadow: `
                0 12px 36px rgba(0,0,0,0.10),
                0 4px 12px rgba(0,0,0,0.06),
                0 0 0 1px ${accent.ring}44,
                inset 0 1.5px 0 rgba(255,255,255,0.95),
                inset 0 -1px 0 rgba(0,0,0,0.04),
                0 0 32px ${accent.ring}22
              `.replace(/\s+/g, " "),
            }}>
            {/* 상단 광택 */}
            <div className="dark:hidden" style={{
              position: "absolute", top: 0, left: 0, right: 0, height: "52%",
              background: "linear-gradient(to bottom, rgba(255,255,255,0.60), rgba(255,255,255,0))",
              borderRadius: "999px 999px 0 0",
              pointerEvents: "none",
            }} />
            <AIMediaPicker disabled={isStreaming || mediaBusy || !historyReady} onChange={setPendingMedia} onBusy={setMediaBusy} onError={setErrorMsg} />
            <input ref={inputRef} type="text" value={input} onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
              placeholder={isStreaming ? "응답 중이야..." : `${robotName}에게 말해봐...`}
              disabled={isStreaming || mediaBusy || !historyReady}
              className="relative min-w-0 flex-1 bg-transparent text-[13.5px] text-gray-700 placeholder:text-gray-400 outline-none disabled:opacity-50 font-medium z-10"/>
            <button type="button" aria-label="음성 입력" title="음성 입력" onClick={startVoice} disabled={isStreaming || isListening}
              className="relative z-10 w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all active:scale-90"
              style={{
                background: isListening
                  ? `linear-gradient(145deg, ${accent.from}, ${accent.to})`
                  : "linear-gradient(145deg, rgba(255,255,255,0.9), rgba(255,255,255,0.6))",
                boxShadow: isListening
                  ? `0 6px 20px ${accent.shadow}, inset 0 1px 0 rgba(255,255,255,0.4)`
                  : "0 3px 10px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.9)",
              }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke={isListening ? "white" : accent.from} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="2" width="6" height="12" rx="3"/>
                <path d="M5 10a7 7 0 0 0 14 0"/>
                <line x1="12" y1="19" x2="12" y2="23"/>
                <line x1="9" y1="23" x2="15" y2="23"/>
              </svg>
            </button>
            <button type="button" aria-label={textRequest ? "답변 중지" : "전송"} title={textRequest ? "답변 중지" : "전송"}
              onClick={() => {
                if (textRequest) {
                  textRequest.abort();
                  setTextRequest(null);
                } else {
                  void send();
                }
              }}
              disabled={!textRequest && (isStreaming || mediaBusy || !historyReady || (!input.trim() && !pendingMedia))}
              className="relative z-10 grid size-9 shrink-0 place-items-center rounded-full text-white transition active:scale-90 disabled:opacity-40"
              style={{
                background: textRequest ? "#4b94b5" : `linear-gradient(145deg, ${accent.from}, ${accent.to})`,
                boxShadow: textRequest ? undefined : `0 6px 20px ${accent.shadow}, inset 0 1px 0 rgba(255,255,255,0.4)`,
              }}>
              {textRequest ? (
                <span aria-hidden="true" className="size-3 rounded-sm bg-[#edfaff]" />
              ) : (
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
              )}
            </button>
          </div>
        </div>

    </div>
  );
}
