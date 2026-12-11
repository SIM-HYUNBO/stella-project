"use client";
import { MessageCircle as UiMessageCircle, Play as UiPlay } from "lucide-react";


import { ChevronLeft as BackIcon } from "lucide-react";
import { navigateBack } from "@/lib/back-navigation";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  collection, addDoc, updateDoc, doc, getDoc,
  query, orderBy, onSnapshot, serverTimestamp,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { db, auth } from "@/app/firebase";

type QnaItem = {
  id: string;
  question: string;
  askerName: string;
  askerUid: string;
  createdAt: any;
  answer: string | null;
  answeredAt: any;
};

const ADMIN = "Stella";

export default function QnaPage() {
  const router = useRouter();
  const [nickname, setNickname] = useState<string | null>(null);
  const [adminModeOn, setAdminModeOn] = useState(false);
  const [uid, setUid] = useState<string>("");
  const [items, setItems] = useState<QnaItem[]>([]);
  const [input, setInput] = useState("");
  const [answerInputs, setAnswerInputs] = useState<Record<string, string>>({});
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setUid(user.uid);
        const snap = await getDoc(doc(db, "users", user.uid));
        setNickname(snap.exists() ? (snap.data().nickname || "유저") : "유저");
      }
    });
    setAdminModeOn(localStorage.getItem("stellaAdminMode") === "true");
    return () => unsub();
  }, []);

  useEffect(() => {
    const q = query(collection(db, "qna"), orderBy("createdAt", "asc"));
    return onSnapshot(q, (snap) => {
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() } as QnaItem)));
    });
  }, []);

  const postQuestion = async () => {
    if (!input.trim() || !nickname) return;
    await addDoc(collection(db, "qna"), {
      question: input.trim(),
      askerName: nickname,
      askerUid: uid,
      createdAt: serverTimestamp(),
      answer: null,
      answeredAt: null,
    });
    setInput("");
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  const postAnswer = async (id: string) => {
    const ans = answerInputs[id]?.trim();
    if (!ans) return;
    await updateDoc(doc(db, "qna", id), {
      answer: ans,
      answeredAt: serverTimestamp(),
    });
    setAnswerInputs((prev) => ({ ...prev, [id]: "" }));
    setAnsweringId(null);
  };

  const formatDate = (ts: any) => {
    if (!ts) return "";
    const d = ts?.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  const isAdmin = nickname === ADMIN && adminModeOn;

  return (
    <main className="relative h-screen flex flex-col overflow-hidden">
      <div className="fixed inset-0 bg-gray-50" />

      {/* 헤더 */}
      <div className="relative z-10 flex items-center min-h-14 px-4 bg-white shrink-0" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <button aria-label="뒤로가기" onClick={() => navigateBack(router)} className="jelly-control w-9 h-9 flex items-center justify-center rounded-xl bg-sky-50 text-sky-600 font-bold text-lg mr-3"><BackIcon aria-hidden="true" size={20} strokeWidth={1.8} className="inline-block shrink-0 align-middle" /></button>
        <div>
          <p className="font-black text-slate-800 text-base">Q&amp;A방</p>
          <p className="text-[10px] text-sky-600 font-semibold -mt-0.5">궁금한 게 있으면 질문하세요</p>
        </div>
        {isAdmin && (
          <span className="ml-auto px-3 py-1 rounded-full bg-sky-200 text-white text-xs font-black">Stella</span>
        )}
      </div>

      {/* 질문 목록 */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {items.length === 0 && (
          <div className="text-center py-20">
            <p className="text-4xl mb-3"><UiMessageCircle aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" /></p>
            <p className="text-sky-600 font-semibold text-sm">아직 질문이 없어요</p>
            <p className="text-slate-400 text-xs mt-1">첫 번째 질문을 남겨보세요!</p>
          </div>
        )}

        {items.map((item) => (
          <div key={item.id} className="space-y-2">

            {/* Q */}
            <div className="flex gap-3 items-start">
              <div className="w-8 h-8 rounded-full bg- flex items-center justify-center text-white font-black text-sm shrink-0">Q</div>
              <div className="flex-1 rounded-[18px] rounded-tl-[6px] bg-white px-4 py-3">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-black text-sky-600">{item.askerName}</p>
                  <p className="text-[10px] text-sky-600">{formatDate(item.createdAt)}</p>
                </div>
                <p className="text-sm text-slate-800 leading-relaxed">{item.question}</p>
              </div>
            </div>

            {/* A — 답변 있을 때 */}
            {item.answer && (
              <div className="flex gap-3 items-start pl-4">
                <div className="w-8 h-8 rounded-full bg-sky-200 flex items-center justify-center text-white font-black text-sm shrink-0">A</div>
                <div className="flex-1 rounded-[18px] rounded-tl-[6px] bg-sky-50 border px-4 py-3">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs font-black text-sky-600">Stella</p>
                    <p className="text-[10px] text-sky-600">{formatDate(item.answeredAt)}</p>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">{item.answer}</p>
                </div>
              </div>
            )}

            {/* A — 미답변 */}
            {!item.answer && (
              <div className="pl-11">
                {isAdmin ? (
                  answeringId === item.id ? (
                    <div className="flex gap-2">
                      <input
                        autoFocus
                        className="jelly-input flex-1 bg-white/80 border rounded-[14px] px-3 py-2 text-sm text-slate-800 placeholder:text-sky-600 outline-none"
                        placeholder="답변 입력..."
                        value={answerInputs[item.id] || ""}
                        onChange={(e) => setAnswerInputs((p) => ({ ...p, [item.id]: e.target.value }))}
                        onKeyDown={(e) => e.key === "Enter" && postAnswer(item.id)}
                      />
                      <button onClick={() => postAnswer(item.id)}
                        className="jelly-control px-4 rounded-[14px] bg-sky-200 text-white font-black text-xs active:scale-95 transition-transform">
                        등록
                      </button>
                      <button onClick={() => setAnsweringId(null)}
                        className="jelly-control px-3 rounded-[14px] bg-gray-100 text-sky-600 font-bold text-xs">
                        취소
                      </button>
                    </div>
                  ) : (
                    <button onClick={() => setAnsweringId(item.id)}
                      className="jelly-control text-xs font-black text-sky-600 border bg-sky-50 rounded-full px-4 py-1.5 active:scale-95 transition-transform">
                      + 답변하기
                    </button>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-sky-600 bg-gray-50 rounded-full px-3 py-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-300 animate-pulse" />
                    답변 대기 중
                  </span>
                )}
              </div>
            )}
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      {/* 질문 입력 (관리자 제외) */}
      {!isAdmin && (
        <div className="relative z-10 flex items-center gap-2 px-4 py-3 bg-white shrink-0">
          <input
            className="jelly-input flex-1 bg-gray-50 rounded-[16px] px-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 outline-none"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && postQuestion()}
            placeholder="궁금한 점을 질문해 보세요"
          />
          <button aria-label="문의 보내기" onClick={postQuestion}
            className="jelly-control w-11 h-11 rounded-[14px] bg-sky-200 text-white font-black active:scale-95 transition-transform flex items-center justify-center">
            <UiPlay aria-hidden="true" className="inline-block h-[1em] w-[1em] shrink-0 align-[-0.12em]" />
          </button>
        </div>
      )}
    </main>
  );
}
