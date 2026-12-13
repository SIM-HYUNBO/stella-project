"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowUpRight, BarChart3, BookOpen, Check, CircleAlert, Keyboard, LoaderCircle, Pencil, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { auth, db } from "@/app/firebase";
import { watchAuthState } from "@/app/authService";
import StudyMathText from "@/components/StudyMathText";
import { apiFetch } from "@/lib/api-fetch";
import { readAIStream } from "@/lib/ai-stream";
import type { AIMedia } from "@/lib/ai-media";
import { parsePracticeGrades, parseWorksheet, splitPracticeTable, type PracticeGrade, type PracticeTable, type PracticeWorksheet } from "@/lib/study-practice";
import "@fontsource/noto-serif-kr/600.css";
import styles from "./practice.module.css";
import { recordStudyGrades, useStudyTimer } from "@/lib/study-stats";

type Answer = { mode: "text" | "handwriting"; work: string; final: string; ink: boolean };
const blankAnswer = (): Answer => ({ mode: "text", work: "", final: "", ink: false });
const freshAnswers = () => Array.from({ length: 3 }, blankAnswer);
let pausedWorksheet: {
  uid: string;
  worksheet: PracticeWorksheet;
  answers: Answer[];
  grades: Record<number, PracticeGrade>;
  handwriting: (ImageData | null)[];
} | null = null;

async function askPractice(practice: "generate" | "grade", content: string, signal: AbortSignal, media?: AIMedia) {
  const response = await apiFetch("/api/ai", {
    method: "POST", headers: { "Content-Type": "application/json" }, signal,
    body: JSON.stringify({ mode: "study", practice, messages: [{ role: "user", content, ...(media && { media }) }] }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    if (response.status === 429) throw new Error("AI 요청이 잠시 많아. 조금 뒤 다시 시도해 줘.");
    throw new Error(body?.error || "AI에 연결하지 못했어. 다시 시도해 줘.");
  }
  if (!response.body) throw new Error("AI 응답이 비어 있어. 다시 시도해 줘.");
  return readAIStream(response.body, () => {});
}

function handwritingSheet(pads: { number: number; canvas: HTMLCanvasElement }[]): AIMedia | undefined {
  if (!pads.length) return undefined;
  const sheet = document.createElement("canvas");
  sheet.width = 768;
  sheet.height = pads.length * 408;
  const ctx = sheet.getContext("2d");
  if (!ctx) throw new Error("손글씨를 준비하지 못했어.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  pads.forEach(({ number, canvas }, index) => {
    const y = index * 408;
    ctx.fillStyle = "#e8edff";
    ctx.fillRect(0, y, sheet.width, 40);
    ctx.font = "bold 26px sans-serif";
    ctx.fillStyle = "#172344";
    ctx.fillText(`Q${number}`, 18, y + 29);
    ctx.drawImage(canvas, 0, y + 40, 768, 360);
  });
  for (const quality of [0.82, 0.65, 0.45, 0.28]) {
    const frame = sheet.toDataURL("image/jpeg", quality);
    if (frame.length <= 220000) return { kind: "image", name: "handwritten-worksheet.jpg", frames: [frame] };
  }
  throw new Error("손글씨 이미지가 너무 커. 글씨를 간단히 정리하거나 텍스트로 제출해 줘.");
}

export default function StudyPracticePage() {
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  useStudyTimer(uid);
  const [worksheet, setWorksheet] = useState<PracticeWorksheet | null>(null);
  const [answers, setAnswers] = useState(freshAnswers);
  const [grades, setGrades] = useState<Record<number, PracticeGrade>>({});
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState("");
  const [touch, setTouch] = useState(false);
  const pads = useRef<(HTMLCanvasElement | null)[]>([]);
  const restoredPads = useRef<(ImageData | null)[]>([]);
  const gradingRequest = useRef<AbortController | null>(null);
  const feedbackSection = useRef<HTMLDivElement>(null);

  useEffect(() => watchAuthState(user => setUid(user?.uid ?? null)), []);
  useEffect(() => {
    const query = window.matchMedia("(hover: none) and (pointer: coarse)");
    const update = () => setTouch(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!uid) return;
    const saved = pausedWorksheet?.uid === uid && attempt === 0 ? pausedWorksheet : null;
    pausedWorksheet = null;
    if (saved) {
      restoredPads.current = saved.handwriting;
      setWorksheet(saved.worksheet);
      setAnswers(saved.answers);
      setGrades(saved.grades);
      setLoading(false);
    }
    const controller = new AbortController();
    if (!saved) {
      setLoading(true);
      setError("");
      setWorksheet(null);
      setAnswers(freshAnswers());
      setGrades({});
      setGrading(false);
      void loadWorksheet();
    }
    async function loadWorksheet() {
      try {
        const snapshot = await getDocs(query(collection(db, "studyChats", uid, "messages"), orderBy("createdAt", "desc"), limit(8)));
        if (controller.signal.aborted || auth.currentUser?.uid !== uid) return;
        const recent = snapshot.docs.map(doc => doc.data()).filter(message => typeof message.content === "string" && message.content.trim());
        const latestReply = recent.findIndex(message => message.role === "ai" || message.role === "assistant");
        if (latestReply < 0) return;
        const transcript = recent.slice(latestReply).reverse().map(message => ({
          speaker: message.role === "user" ? "학습자" : "AI",
          text: message.content.slice(0, 2500),
        }));
        const raw = await askPractice("generate", JSON.stringify(transcript), controller.signal);
        if (!controller.signal.aborted && auth.currentUser?.uid === uid) setWorksheet(parseWorksheet(raw));
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "문제를 불러오지 못했어.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    return () => {
      controller.abort();
      gradingRequest.current?.abort();
      gradingRequest.current = null;
    };
  }, [uid, attempt]);

  const handwritten = (answer: Answer) => touch && answer.mode === "handwriting";
  const isComplete = (answer: Answer) => handwritten(answer) ? answer.ink : Boolean(answer.final.trim());
  const filled = answers.filter(isComplete).length;
  const remaining = worksheet?.questions.map((_, index) => index + 1).filter(number => !grades[number]) || [];
  const ready = filled === 3 && remaining.length > 0 && !grading;
  const updateAnswer = (index: number, changes: Partial<Answer>) => {
    setAnswers(current => current.map((answer, i) => i === index ? { ...answer, ...changes } : answer));
  };
  const pauseWorksheet = () => {
    if (!uid || !worksheet) return;
    const handwriting = answers.map((answer, index) => {
      if (!answer.ink) return null;
      const canvas = pads.current[index];
      return canvas?.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height) ?? null;
    });
    pausedWorksheet = { uid, worksheet, answers, grades, handwriting };
  };
  const resetProblem = (number: number) => {
    setGrades(current => {
      const next = { ...current };
      delete next[number];
      return next;
    });
    const canvas = pads.current[number - 1];
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    updateAnswer(number - 1, { final: "", work: "", ink: false });
  };

  async function grade() {
    if (!ready || !worksheet || gradingRequest.current) return;
    const controller = new AbortController();
    gradingRequest.current = controller;
    setGrading(true);
    setError("");
    try {
      const handwriting: { number: number; canvas: HTMLCanvasElement }[] = [];
      const submissions = remaining.map(number => {
        const index = number - 1;
        const answer = answers[index];
        const problem = worksheet.questions[index];
        if (handwritten(answer)) {
          const canvas = pads.current[index];
          if (!canvas) throw new Error(`${number}번 손글씨를 불러오지 못했어.`);
          handwriting.push({ number, canvas });
          return { number, ...problem, input: "첨부된 손글씨" };
        }
        return { number, ...problem, work: answer.work.trim(), final: answer.final.trim() };
      });
      const raw = await askPractice("grade", JSON.stringify(submissions), controller.signal, handwritingSheet(handwriting));
      if (controller.signal.aborted) return;
      const results = parsePracticeGrades(raw, remaining);
      if (uid && auth.currentUser?.uid === uid) recordStudyGrades(uid, results.map(result => result.result));
      setGrades(current => ({ ...current, ...Object.fromEntries(results.map(result => [result.number, result])) }));
      requestAnimationFrame(() => feedbackSection.current?.focus());
      const notes = results.filter(result => result.result !== "unclear").map(result => ({
        ...worksheet.questions[result.number - 1], topic: worksheet.topic, feedback: result.feedback,
        result: result.result, answer: handwritten(answers[result.number - 1]) ? "손글씨로 제출" : answers[result.number - 1].final.trim(),
      }));
      if (notes.length && uid && auth.currentUser?.uid === uid) {
        try {
          const response = await apiFetch("/api/study-mistakes", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: notes }),
          });
          if (!response.ok) throw new Error();
        } catch { setError("채점은 끝났지만 오답 노트에 저장하지 못했어."); }
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "채점하지 못했어. 다시 시도해 줘.");
    } finally {
      if (gradingRequest.current === controller) {
        gradingRequest.current = null;
        setGrading(false);
      }
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.top}>
          <Link href="/studyai" className={styles.back}><ArrowLeft size={17} aria-hidden="true" /> 학습 채팅</Link>
          <div className="flex items-center gap-3">
            {uid && <Link href="/studyai/mistakes" onClick={pauseWorksheet} className="inline-flex min-h-10 items-center whitespace-nowrap rounded-xl border border-emerald-200 bg-white px-3 text-sm font-bold text-emerald-900 dark:border-slate-700 dark:text-emerald-200">오답 노트</Link>}
            {uid && <Link href="/studyai/stats" onClick={pauseWorksheet} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-sm font-bold text-emerald-900 dark:border-slate-700 dark:text-emerald-200">
              <BarChart3 size={15} aria-hidden="true" />통계
            </Link>}
            <BookOpen size={21} aria-hidden="true" className={styles.brand} />
          </div>
        </header>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <h1>풀어보기</h1>
            <p>{worksheet ? worksheet.topic : "최근 대화로 만드는 연습 문제"}</p>
            <div className={styles.heroActions}>
              <Link href="/studyai/stress" className={styles.stressLink} onClick={pauseWorksheet}><Sparkles size={15} aria-hidden="true" /> 스트레스 풀기</Link>
              {worksheet && <div className={styles.progress} aria-label={`정답 입력 ${filled}/3`}><span>{filled}<small> / 3</small></span><progress max={3} value={filled} /></div>}
            </div>
          </div>
          <Image src="/characters/studying-wagie.png" alt="책을 펼치고 연필로 공부하는 와기" width={1254} height={1254}
            sizes="(max-width: 640px) 32vw, (max-width: 840px) 27vw, 250px" className={styles.heroMascot} priority />
        </section>

        {uid === null ? (
          <div className={styles.empty}><p>로그인하면 최근 학습 대화로 문제를 만들 수 있어.</p><Link href="/login">로그인</Link></div>
        ) : loading ? (
          <div className={styles.empty} role="status"><LoaderCircle aria-hidden="true" className="animate-spin" /><p>최근 대화를 읽고 문제를 만들고 있어…</p></div>
        ) : !worksheet ? (
          <div className={styles.empty}>
            {error ? <><p role="alert">{error}</p><button type="button" onClick={() => setAttempt(value => value + 1)}>다시 시도</button></>
              : <><p>문제를 만들 학습 대화가 아직 없어.</p><Link href="/studyai">학습 채팅으로</Link></>}
          </div>
        ) : (
          <>
            <div ref={feedbackSection} tabIndex={-1} role="status" className={styles.resultSummary}>
              {Object.keys(grades).length > 0 && `정답 ${Object.values(grades).filter(item => item.result === "correct").length}개 / 전체 3문제`}
            </div>
            <div className={styles.worksheet}>
              {worksheet.questions.map(({ question, table }, index) => {
                const number = index + 1;
                const answer = answers[index];
                const feedback = grades[number];
                const explanation = feedback ? splitPracticeTable(feedback.feedback) : null;
                const penMode = handwritten(answer);
                return (
                  <article className={styles.card} key={number} aria-labelledby={`question-${number}`}>
                    <div className={styles.question}>
                      <span className={styles.number} id={`question-${number}`}>문제 {number}</span>
                      <div className={styles.questionText}><StudyMathText text={question} /></div>
                      {table && <WorksheetTable table={table} caption={`${number}번 문제 자료`} />}
                    </div>
                    <div className={styles.answer}>
                      {touch && (
                        <div className={styles.switcher} role="group" aria-label={`${number}번 입력 방식`}>
                          <button type="button" disabled={grading || Boolean(feedback)} aria-pressed={!penMode} onClick={() => updateAnswer(index, { mode: "text" })}><Keyboard size={15} aria-hidden="true" />텍스트</button>
                          <button type="button" disabled={grading || Boolean(feedback)} aria-pressed={penMode} onClick={() => updateAnswer(index, { mode: "handwriting" })}><Pencil size={14} aria-hidden="true" />손글씨</button>
                        </div>
                      )}
                      {!penMode && <>
                        <label htmlFor={`work-${number}`}>풀이 과정</label>
                        <textarea id={`work-${number}`} rows={3} maxLength={3000} value={answer.work}
                          readOnly={grading || Boolean(feedback)} placeholder="계산하거나 생각한 과정을 적어 줘."
                          onChange={event => updateAnswer(index, { work: event.target.value })} />
                        <label htmlFor={`answer-${number}`}>최종 답</label>
                        <textarea id={`answer-${number}`} rows={1} maxLength={1000} value={answer.final}
                          readOnly={grading || Boolean(feedback)} placeholder="정답을 적어 줘."
                          onChange={event => updateAnswer(index, { final: event.target.value })} />
                      </>}
                      {touch && <div hidden={!penMode}>
                        <div className={styles.penHeader}><span>손글씨 풀이와 최종 답</span>
                          <button type="button" disabled={!answer.ink || grading || Boolean(feedback)} onClick={() => {
                            const canvas = pads.current[index];
                            canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
                            updateAnswer(index, { ink: false });
                          }}>지우기</button>
                        </div>
                        <HandwritingPad
                          number={number} disabled={grading || Boolean(feedback)}
                          saveCanvas={canvas => {
                            pads.current[index] = canvas;
                            const restored = restoredPads.current[index];
                            if (canvas && restored) {
                              canvas.getContext("2d")?.putImageData(restored, 0, 0);
                              restoredPads.current[index] = null;
                            }
                          }}
                          onInk={() => { if (!answer.ink) updateAnswer(index, { ink: true }); }}
                        />
                      </div>}
                    </div>
                    {feedback && (
                      <div className={styles.feedback} data-result={feedback.result}>
                        <h2>{feedback.result === "correct" ? <Check size={17} aria-hidden="true" /> : <CircleAlert size={17} aria-hidden="true" />}
                          {feedback.result === "correct" ? "정답" : feedback.result === "incorrect" ? "오답" : "답을 확인하기 어려워"}</h2>
                        <div className={styles.feedbackText}><StudyMathText text={explanation.text} /></div>
                        {explanation.table && <WorksheetTable table={explanation.table} caption={`${number}번 풀이 표`} />}
                        {feedback.result !== "correct" && <button type="button" disabled={grading} onClick={() => resetProblem(number)}><RotateCcw size={14} aria-hidden="true" /> 다시 풀기</button>}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            <div className={styles.submit}>
              {error && <p role="alert">{error}</p>}
              <button type="button" disabled={!ready} onClick={() => void grade()}>
                {grading ? <><LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> 채점하는 중</> : <>채점하기 <ArrowUpRight size={17} aria-hidden="true" /></>}
              </button>
              {filled < 3 && <small>세 문제의 답을 모두 채우면 채점할 수 있어.</small>}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function WorksheetTable({ table, caption }: { table: PracticeTable; caption: string }) {
  return <div className={styles.tableFrame}>
    <table className={styles.dataTable}>
      <caption className="sr-only">{caption}</caption>
      <thead><tr>{table.headers.map((cell, index) => (
        <th scope="col" key={index}><StudyMathText text={cell} /></th>
      ))}</tr></thead>
      <tbody>{table.rows.map((row, index) => (
        <tr key={index}>{row.map((cell, column) => <td key={column}><StudyMathText text={cell} /></td>)}</tr>
      ))}</tbody>
    </table>
  </div>;
}

function HandwritingPad({ number, disabled, saveCanvas, onInk }: {
  number: number; disabled: boolean; saveCanvas: (canvas: HTMLCanvasElement | null) => void; onInk: () => void;
}) {
  const stroke = useRef<{ id: number; x: number; y: number } | null>(null);
  const position = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height };
  };
  const paint = (event: PointerEvent<HTMLCanvasElement>, start: boolean) => {
    if (disabled || (!start && stroke.current?.id !== event.pointerId) || (start && stroke.current)) return;
    const ctx = event.currentTarget.getContext("2d");
    if (!ctx) return;
    const { x, y } = position(event);
    if (start) event.currentTarget.setPointerCapture(event.pointerId);
    ctx.beginPath();
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#17223d";
    ctx.moveTo(stroke.current?.x ?? x, stroke.current?.y ?? y);
    ctx.lineTo(start ? x + 0.01 : x, y);
    ctx.stroke();
    stroke.current = { id: event.pointerId, x, y };
    if (start) onInk();
  };
  const end = (event: PointerEvent<HTMLCanvasElement>) => {
    if (stroke.current?.id === event.pointerId) stroke.current = null;
  };
  return <canvas ref={saveCanvas} width={768} height={360} className={styles.pad}
    aria-label={`문제 ${number} 손글씨 입력`}
    onPointerDown={event => paint(event, true)} onPointerMove={event => paint(event, false)}
    onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} />;
}
