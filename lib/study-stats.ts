"use client";

import { useEffect, useState } from "react";

type Stats = { correct: number; graded: number; days: Record<string, number> };
const eventName = "wagie-study-stats";
const empty = (): Stats => ({ correct: 0, graded: 0, days: {} });
const key = (uid: string) => `${eventName}:${uid}`;
const day = (time: number) => new Date(time + 9 * 3600000).toISOString().slice(0, 10);

function read(uid: string): Stats {
  try { return JSON.parse(localStorage.getItem(key(uid)) || "null") ?? empty(); }
  catch { return empty(); }
}

function update(uid: string, change: (stats: Stats) => void) {
  const stats = read(uid);
  change(stats);
  try { localStorage.setItem(key(uid), JSON.stringify(stats)); }
  catch { return; }
  window.dispatchEvent(new Event(eventName));
}

export function recordStudyGrades(uid: string, results: string[]) {
  update(uid, stats => {
    stats.correct += results.filter(result => result === "correct").length;
    stats.graded += results.filter(result => result === "correct" || result === "incorrect").length;
  });
}

export function studyWeek(now = Date.now()) {
  const mondayOffset = (new Date(now + 9 * 3600000).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => day(now + (i - mondayOffset) * 86400000));
}

export function useStudyStats(uid?: string | null) {
  const [stats, setStats] = useState(empty);
  useEffect(() => {
    const refresh = () => setStats(uid ? read(uid) : empty());
    refresh();
    window.addEventListener(eventName, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(eventName, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [uid]);
  return stats;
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
    const timer = window.setInterval(flush, 5000);
    window.addEventListener("pointerdown", activity);
    window.addEventListener("keydown", activity);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      flush();
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", activity);
      window.removeEventListener("keydown", activity);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [uid]);
}
