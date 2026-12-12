"use client";

import { useEffect } from "react";
import { auth } from "@/app/firebase";

export type StudyStats = { correct: number; graded: number; days: Record<string, number> };
const empty = (): StudyStats => ({ correct: 0, graded: 0, days: {} });
const key = (uid: string) => `wagie-study-stats:${uid}`;
const synced = new Map<string, string>();
const day = (time: number) => new Date(time + 9 * 3600000).toISOString().slice(0, 10);

function read(uid: string): StudyStats {
  try { return JSON.parse(localStorage.getItem(key(uid)) || "null") ?? empty(); }
  catch { return empty(); }
}

function update(uid: string, change: (stats: StudyStats) => void) {
  const stats = read(uid);
  change(stats);
  try { localStorage.setItem(key(uid), JSON.stringify(stats)); }
  catch { return; }
}

export async function syncStudyStats(uid: string, summary = false, signal?: AbortSignal): Promise<StudyStats | null> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid) return null;
  const deviceKey = "wagie-study-stats-device";
  let device = localStorage.getItem(deviceKey);
  if (!device) {
    device = crypto.randomUUID();
    localStorage.setItem(deviceKey, device);
  }
  const stats = read(uid);
  const cutoff = day(Date.now() - 35 * 86400000);
  const days = Object.fromEntries(Object.entries(stats.days).filter(([date]) => date >= cutoff));
  const snapshot = JSON.stringify({ ...stats, days });
  if (!summary && synced.get(uid + device) === snapshot) return null;
  const token = await user.getIdToken();
  if (auth.currentUser?.uid !== uid) return null;
  const response = await fetch("/api/study-stats", {
    method: "POST", signal, keepalive: !summary,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ device, stats: { ...stats, days }, summary }),
  });
  if (!response.ok) throw new Error("학습 기록을 동기화하지 못했어. 잠시 후 다시 시도해 줘.");
  synced.set(uid + device, snapshot);
  return summary ? response.json() : null;
}

export function recordStudyGrades(uid: string, results: string[]) {
  update(uid, stats => {
    stats.correct += results.filter(result => result === "correct").length;
    stats.graded += results.filter(result => result === "correct" || result === "incorrect").length;
  });
  void syncStudyStats(uid).catch(() => {});
}

export function studyWeek(now = Date.now()) {
  const mondayOffset = (new Date(now + 9 * 3600000).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => day(now + (i - mondayOffset) * 86400000));
}

export function useStudyTimer(uid?: string | null) {
  useEffect(() => {
    if (!uid) return;
    let last = Date.now();
    let activeUntil = last + 60000;
    let visible = !document.hidden;
    const flush = () => {
      const now = Date.now();
      const end = Math.min(now, activeUntil);
      const from = Math.max(last, now - 15000);
      last = now;
      if (!visible || end <= from) return;
      update(uid, stats => {
        const first = day(from);
        const midnight = Date.parse(first + "T00:00:00+09:00") + 86400000;
        const firstEnd = Math.min(end, midnight);
        stats.days[first] = (stats.days[first] || 0) + firstEnd - from;
        if (end > midnight) {
          const next = day(midnight);
          stats.days[next] = (stats.days[next] || 0) + end - midnight;
        }
      });
    };
    const activity = () => { flush(); activeUntil = Date.now() + 60000; };
    const visibility = () => {
      flush();
      visible = !document.hidden;
      if (visible) activeUntil = Date.now() + 60000;
    };
    const sync = () => { flush(); void syncStudyStats(uid).catch(() => {}); };
    const timer = window.setInterval(sync, 12000);
    window.addEventListener("pointerdown", activity);
    window.addEventListener("keydown", activity);
    window.addEventListener("pagehide", sync);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      sync();
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", activity);
      window.removeEventListener("keydown", activity);
      window.removeEventListener("pagehide", sync);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [uid]);
}
