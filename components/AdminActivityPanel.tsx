"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-fetch";

type UserActivity = {
  id: string;
  nickname: string;
  lastVisitAt: number;
  chatCount: number | null;
  aiCount: number | null;
};

const visitTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
});

function formatCount(count: number | null) {
  return count === null ? "집계 불가" : `${count.toLocaleString("ko-KR")}건`;
}

export default function AdminActivityPanel() {
  const [users, setUsers] = useState<UserActivity[] | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void apiFetch("/api/admin/activity", { signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!controller.signal.aborted) setUsers(data.users);
    }).catch(error => {
      if (!controller.signal.aborted) {
        setUsers(null);
        setError(error instanceof Error ? error.message : "사용자 활동을 불러오지 못했어.");
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [refresh]);

  return (
    <section aria-labelledby="user-activity-heading" aria-busy={loading} className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="user-activity-heading" className="text-lg font-bold">사용자 활동</h2>
          <p className="mt-1 text-sm text-white/60">최근 24시간 · 최근 접속한 최대 20명 · 한국 시간</p>
        </div>
        <button type="button" disabled={loading} onClick={() => setRefresh(value => value + 1)}
          className="shrink-0 rounded-xl bg-white/10 px-3 py-2 text-xs disabled:opacity-50">
          새로고침
        </button>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-950 p-3 text-sm text-red-200">{error}</p>}
      {loading && <p role="status" className="text-sm text-white/60">활동을 불러오는 중…</p>}
      {!loading && users?.length === 0 && <p className="text-sm text-white/60">최근 24시간에 기록된 접속이 없어.</p>}
      {!!users?.length && <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/5">
        {users.map(user => (
          <li key={user.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4">
            <div className="min-w-0">
              <p className="break-words font-semibold">{user.nickname}</p>
              <p className="text-xs text-white/60">
                마지막 접속 <time dateTime={new Date(user.lastVisitAt).toISOString()}>{visitTime.format(user.lastVisitAt)}</time>
              </p>
            </div>
            <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <div className="flex gap-1.5"><dt className="text-white/60">채팅 전송</dt><dd>{formatCount(user.chatCount)}</dd></div>
              <div className="flex gap-1.5"><dt className="text-white/60">와기 AI 질문</dt><dd>{formatCount(user.aiCount)}</dd></div>
            </dl>
          </li>
        ))}
      </ul>}
    </section>
  );
}
