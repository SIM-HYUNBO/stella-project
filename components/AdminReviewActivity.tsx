"use client";

import { useEffect, useState } from "react";
import { Radio, RefreshCw } from "lucide-react";
import { auth } from "@/app/firebase";
import { SCREEN_LABELS, type ActivityScreen, type ScreenEvent } from "@/lib/admin-activity";
import { REVIEW_ACTION_LABELS, REVIEW_STATUS_LABELS, REVIEW_HEARTBEAT_MS, REVIEW_POLL_MS, type ReviewActionEvent } from "@/lib/review-activity";

type ReviewSnapshot = {
  asOf: number;
  account: null | {
    nickname: string;
    exists: boolean;
    selectedAt: number;
    lastSeenAt: number | null;
    currentScreen: ActivityScreen | null;
    screens: ScreenEvent[];
    actions: ReviewActionEvent[];
  };
};

const time = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
});
const buttonStyle = "rounded-lg border border-slate-700 px-3 py-2 text-xs hover:bg-slate-800 disabled:opacity-50";
const endpoint = "/api/admin/review-activity";

async function reviewRequest(options: RequestInit = {}) {
  const user = auth.currentUser;
  if (!user) throw Error("관리자 로그인이 필요해.");
  const token = await user.getIdToken();
  if (auth.currentUser !== user) throw Error("로그인 계정이 바뀌었어.");
  const response = await fetch(endpoint, {
    ...options, cache: "no-store",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "심사용 활동을 불러오지 못했어.");
  return data;
}

export default function AdminReviewActivity() {
  const [snapshot, setSnapshot] = useState<ReviewSnapshot | null>(null);
  const [revision, setRevision] = useState(0);
  const [nickname, setNickname] = useState("");
  const [testAccount, setTestAccount] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [filter, setFilter] = useState<"all" | "screen" | "action" | "issue">("all");

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending = false;
    const load = async () => {
      if (pending || controller.signal.aborted || document.hidden) return;
      pending = true;
      let configured = true;
      try {
        const data: ReviewSnapshot = await reviewRequest({ signal: controller.signal });
        if (controller.signal.aborted) return;
        configured = !!data.account?.exists;
        setSnapshot(data);
        setLoadError("");
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : "연결을 확인해 줘.");
      } finally {
        pending = false;
        if (configured && !controller.signal.aborted && !document.hidden) timer = setTimeout(load, REVIEW_POLL_MS);
      }
    };
    const onVisibility = () => {
      clearTimeout(timer);
      if (!document.hidden) void load();
    };
    void load();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [revision]);

  const configure = async (action: "select" | "clear") => {
    setSaveError("");
    setSaving(true);
    try {
      await reviewRequest({ method: "POST", body: JSON.stringify({ action, nickname, testAccount }) });
      setSnapshot(null);
      setNickname("");
      setTestAccount(false);
      setRevision(value => value + 1);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "심사용 계정을 변경하지 못했어.");
    } finally { setSaving(false); }
  };

  const account = snapshot?.account;
  const recent = !!(snapshot && account?.lastSeenAt && snapshot.asOf - account.lastSeenAt <= 2 * REVIEW_HEARTBEAT_MS);
  const rows = [
    ...(account?.screens ?? []).map(event => ({
      at: event.at, kind: "screen", label: SCREEN_LABELS[event.screen] + " 열기", result: "화면 이동", issue: false,
    })),
    ...(account?.actions ?? []).map(event => ({
      at: event.at, kind: "action", label: REVIEW_ACTION_LABELS[event.action],
      result: REVIEW_STATUS_LABELS[event.status] + (event.durationMs === undefined ? "" : ` · ${(event.durationMs / 1000).toFixed(1)}초`),
      issue: ["denied", "failed", "limited"].includes(event.status),
    })),
  ].sort((a, b) => b.at - a.at);
  const filtered = rows.filter(row => filter === "all" || row.kind === filter || (filter === "issue" && row.issue));

  return <section aria-labelledby="review-activity-title" className="space-y-4 rounded-xl border border-slate-700 bg-[#111a29] p-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 id="review-activity-title" className="flex items-center gap-2 text-sm font-semibold">
          <Radio className="text-sky-300" size={17} aria-hidden="true" /> 심사용 계정 활동
        </h2>
        <p className="mt-1 text-xs text-slate-400">App Store Connect에 제공한 테스트 계정을 지정해 줘. 화면을 열어 두면 5초마다 갱신돼.</p>
      </div>
      <button type="button" className={buttonStyle + " flex items-center gap-2"} onClick={() => setRevision(value => value + 1)}>
        <RefreshCw size={14} aria-hidden="true" /> 지금 갱신
      </button>
    </div>
    {loadError && <p role="alert" className="text-sm text-amber-200">{loadError}</p>}
    {saveError && <p role="alert" className="text-sm text-red-200">{saveError}</p>}
    {!snapshot && !loadError && <p role="status" className="text-xs text-slate-400">심사용 계정 설정을 불러오는 중…</p>}
    {account ? <>
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-lg bg-[#0b1422] p-3">
          <p className="text-xs text-slate-400">테스트 계정</p>
          <p className="mt-1 break-words text-sm font-semibold">{account.nickname}</p>
          <p className={recent && !loadError ? "mt-1 text-xs text-emerald-300" : "mt-1 text-xs text-slate-400"}>
            {!account.exists ? "삭제된 계정" : recent && !loadError ? "최근 활동 신호 있음" : "최근 활동 신호 없음"}
          </p>
        </div>
        <div className="rounded-lg bg-[#0b1422] p-3">
          <p className="text-xs text-slate-400">마지막으로 확인한 화면</p>
          <p className="mt-1 text-sm">{account.currentScreen ? SCREEN_LABELS[account.currentScreen] : "기록 대기 중"}</p>
        </div>
        <div className="rounded-lg bg-[#0b1422] p-3">
          <p className="text-xs text-slate-400">마지막 활동 신호 · 한국 시간</p>
          <p className="mt-1 text-sm tabular-nums">{account.lastSeenAt ? time.format(account.lastSeenAt) : "기록 대기 중"}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-xs text-slate-400">
          활동 종류
          <select className="rounded-lg border border-slate-700 bg-[#0b1422] px-2 py-1.5 text-slate-100"
            value={filter} onChange={event => setFilter(event.target.value as typeof filter)}>
            <option value="all">전체</option><option value="screen">화면 열기</option>
            <option value="action">기능 실행</option><option value="issue">오류·권한·한도</option>
          </select>
        </label>
        <span className="text-xs text-slate-400">{filtered.length}건 · 최근 24시간 · 최신순</span>
        <button type="button" disabled={saving} className={buttonStyle} onClick={() => void configure("clear")}>모니터링 해제</button>
      </div>
      {filtered.length === 0 ? <p className="py-3 text-sm text-slate-400">{rows.length ? "이 조건에 맞는 기록이 없어." : "지정 이후 수집된 활동이 없어."}</p> :
        <ol className="max-h-80 divide-y divide-slate-800 overflow-auto rounded-lg border border-slate-800">
          {filtered.map((row, index) => <li key={row.at + "-" + row.label + "-" + index}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-2 text-xs sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <span className="font-medium">{row.label}</span>
            <span className={row.issue ? "text-amber-200" : "text-sky-200"}>{row.result}</span>
            <time className="tabular-nums text-slate-400" dateTime={new Date(row.at).toISOString()}>{time.format(row.at)}</time>
          </li>)}
        </ol>}
    </> : snapshot && <form className="space-y-3" onSubmit={event => { event.preventDefault(); void configure("select"); }}>
      <label className="block text-xs text-slate-300">테스트 계정 닉네임
        <input required autoComplete="off" value={nickname} onChange={event => setNickname(event.target.value)} maxLength={30}
          placeholder="정확한 닉네임" className="mt-1 block w-full max-w-xs rounded-lg border border-slate-700 bg-[#0b1422] px-3 py-2 text-sm" />
      </label>
      <label className="flex items-center gap-2 text-xs text-slate-300">
        <input required type="checkbox" checked={testAccount} onChange={event => setTestAccount(event.target.checked)} />
        심사 전용 테스트 계정임을 확인했어.
      </label>
      <button type="submit" className={buttonStyle} disabled={saving || !testAccount || !nickname.trim()}>모니터링 시작</button>
    </form>}
  </section>;
}
