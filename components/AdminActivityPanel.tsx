"use client";

import { useEffect, useRef, useState } from "react";
import { Activity, Bot, Clock3, GraduationCap, LayoutGrid, MessageSquare, RefreshCw, Search, Users } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { apiFetch } from "@/lib/api-fetch";
import AdminReviewActivity from "./AdminReviewActivity";
import { ACTIVITY_RECENT_MS, ACTIVITY_SAMPLE_LIMIT, SCREEN_LABELS, type ActivityDashboard, type ActivityEvent, type ActivityPeriod, type ActivityUser } from "@/lib/admin-activity";

const visitTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
});

const shortTime = new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const periods: ActivityPeriod[] = ["1", "6", "24"];
const formatCount = (value: number | null) => value === null ? "—" : value.toLocaleString("ko-KR");
const surface = "min-w-0 rounded-xl border border-slate-800 bg-[#111a29]";
const control = "rounded-lg border border-slate-700 bg-[#0b1422] px-3 py-2 text-xs text-slate-200";

const eventTypes = { all: "전체", screen: "화면 이용", chat: "채팅", ai: "와기 AI", study: "학습용 AI" };

function ActivityTimeline({ id, hours, refresh }: { id: string; hours: ActivityPeriod; refresh: number }) {
  const [result, setResult] = useState<{ events: ActivityEvent[]; unavailable: string[] } | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<keyof typeof eventTypes>("all");

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError("");
    void apiFetch(`/api/admin/activity?user=${encodeURIComponent(id)}&hours=${hours}`, { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!controller.signal.aborted) setResult(data);
      }).catch(cause => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "상세 활동을 불러오지 못했어.");
      });
    return () => controller.abort();
  }, [id, hours, refresh]);

  const events = result?.events.filter(event => filter === "all" || event.kind === filter);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">최근 활동</p>
        <select aria-label="활동 종류" value={filter} onChange={event => setFilter(event.target.value as keyof typeof eventTypes)}
          className="rounded-lg bg-slate-800 px-2 py-1 text-xs">
          {Object.entries(eventTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
      {!result && !error && <p role="status" className="text-sm text-white/60">상세 활동을 불러오는 중…</p>}
      {!!result?.unavailable.length && <p role="status" className="text-xs text-amber-200">{result.unavailable.join(", ")} 기록을 불러오지 못했어.</p>}
      {events?.length === 0 && <p className="text-sm text-white/60">표시할 활동이 없어.</p>}
      {!!events?.length && <>
        <p className="text-xs text-white/60">기록 {events.length}건 · 최신순</p>
        <ol className="max-h-96 divide-y divide-white/10 overflow-y-auto pr-2">
          {events.map((event, index) => (
            <li key={`${event.kind}-${event.at}-${index}`} className="flex flex-wrap items-center justify-between gap-1 py-2.5 text-sm">
              <span>{event.label}</span>
              <time className="text-xs tabular-nums text-white/60" dateTime={new Date(event.at).toISOString()}>{visitTime.format(event.at)}</time>
            </li>
          ))}
        </ol>
      </>}
    </div>
  );
}

function DashboardCharts({ dashboard }: { dashboard: ActivityDashboard }) {
  return <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
    <section className={surface + " p-4"} aria-label="시간대별 활동 추이">
      <h2 className="text-sm font-semibold">시간대별 활동 추이</h2>
      <div className="mb-2 mt-2 flex gap-4 text-xs">
        <span className="text-sky-300">● 화면 열기</span><span className="text-emerald-300">● 이용 사용자</span>
      </div>
      <div className="h-56 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={dashboard.timeline} margin={{ top: 10, right: 14, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#273549" vertical={false} strokeDasharray="3 4" />
            <XAxis dataKey="at" tickFormatter={value => shortTime.format(value)} tick={{ fill: "#94a3b8", fontSize: 10 }} minTickGap={24} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} width={28} tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip labelFormatter={value => visitTime.format(Number(value))} contentStyle={{ background: "#101927", border: "1px solid #334155", borderRadius: 10 }} />
            <Area type="monotone" dataKey="screens" name="화면 열기" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.15} strokeWidth={2} isAnimationActive={false} />
            <Area type="monotone" dataKey="visitors" name="이용 사용자" stroke="#34d399" fill="#34d399" fillOpacity={0.09} strokeWidth={2} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
    <section className={surface + " p-4"} aria-label="많이 열어본 화면">
      <h2 className="text-sm font-semibold">많이 열어본 화면</h2>
      {!dashboard.screens.length && <p className="mt-4 text-sm text-slate-400">기록된 화면 이용이 없어.</p>}
      <ol className="mt-3 max-h-56 space-y-3 overflow-y-auto pr-1">
        {dashboard.screens.map(item => <li key={item.screen}>
          <div className="mb-1 flex justify-between gap-2 text-xs"><span>{SCREEN_LABELS[item.screen]}</span><span className="shrink-0 tabular-nums text-slate-400">{formatCount(item.count)}회 · {formatCount(item.users)}명</span></div>
          <div aria-hidden="true" className="h-1.5 rounded bg-slate-800"><div className="h-full rounded bg-sky-400/75" style={{ width: (100 * item.count / dashboard.screens[0].count) + "%" }} /></div>
        </li>)}
      </ol>
    </section>
  </div>;
}

export default function AdminActivityPanel() {
  const [dashboard, setDashboard] = useState<ActivityDashboard | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [hours, setHours] = useState<ActivityPeriod>("24");
  const [sort, setSort] = useState<"latest" | "screenCount" | "chatCount" | "aiCount" | "studyCount">("latest");
  const [recentOnly, setRecentOnly] = useState(false);
  const detailRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void apiFetch("/api/admin/activity?hours=" + hours, { signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!controller.signal.aborted) setDashboard(data);
    }).catch(cause => {
      if (!controller.signal.aborted) {
        setDashboard(null);
        setError(cause instanceof Error ? cause.message : "사용자 활동을 불러오지 못했어.");
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [hours, refresh]);

  useEffect(() => {
    if (selected && window.matchMedia("(max-width: 1279px)").matches) {
      detailRef.current?.scrollIntoView({ block: "start" });
    }
  }, [selected]);

  const users = dashboard?.users ?? [];
  const active = users.find(user => user.id === selected);
  const isRecent = (user: ActivityUser) => !!dashboard && dashboard.asOf - user.lastVisitAt <= ACTIVITY_RECENT_MS;
  const search = query.trim().toLocaleLowerCase("ko-KR");
  const visibleUsers = users.filter(user => user.nickname.toLocaleLowerCase("ko-KR").includes(search) && (!recentOnly || isRecent(user)))
    .sort((a, b) => (sort === "latest" ? 0 : (b[sort] ?? -1) - (a[sort] ?? -1)) || b.lastVisitAt - a.lastVisitAt);
  const total = (field: "screenCount" | "chatCount" | "aiCount" | "studyCount") =>
    users.some(user => user[field] === null) ? null : users.reduce((value, user) => value + (user[field] ?? 0), 0);
  const metrics = dashboard && [
    { label: "기간 내 접속", icon: Users, value: dashboard.totals.visitors, unit: "명", color: "text-sky-300" },
    { label: "최근 15분 접속", icon: Activity, value: dashboard.totals.recentVisitors, unit: "명", color: "text-emerald-300" },
    { label: "화면 열기", icon: LayoutGrid, value: total("screenCount"), unit: "건", color: "text-blue-300" },
    { label: "채팅 전송", icon: MessageSquare, value: total("chatCount"), unit: "건", color: "text-cyan-300" },
    { label: "와기 AI 질문", icon: Bot, value: total("aiCount"), unit: "건", color: "text-violet-300" },
    { label: "학습 AI 질문", icon: GraduationCap, value: total("studyCount"), unit: "건", color: "text-amber-300" },
  ];

  return <section aria-label="사용자 활동 대시보드" className="space-y-5">
    <AdminReviewActivity />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Clock3 size={15} aria-hidden="true" />
        {dashboard ? "한국 시간 · " + visitTime.format(dashboard.asOf) + " 기준" : "한국 시간"}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="조회 기간" className="flex rounded-lg border border-slate-700 bg-[#101927] p-0.5">
          {periods.map(value => <button key={value} type="button" aria-pressed={hours === value}
            onClick={() => { if (value !== hours) { setDashboard(null); setHours(value); } }}
            className={"rounded-md px-2.5 py-1.5 text-xs " + (hours === value ? "bg-sky-400/20 text-sky-200" : "text-slate-400")}>
            {value}시간
          </button>)}
        </div>
        <button type="button" disabled={loading} onClick={() => setRefresh(value => value + 1)}
          className={control + " flex items-center gap-2 disabled:opacity-50"}><RefreshCw size={14} aria-hidden="true" /> 새로고침</button>
      </div>
    </div>
    {error && <p role="alert" className="rounded-xl border border-red-800 bg-red-950 p-3 text-sm text-red-200">{error}</p>}
    {loading && <p role="status" className="text-sm text-slate-400">활동 기록을 불러오는 중…</p>}
    {dashboard && metrics && <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
        {metrics.map(({ label, value, unit, color, icon: Icon }) => <div key={label} className={surface + " p-3.5"}>
          <div className="flex items-center gap-2 text-xs text-slate-400"><Icon size={16} aria-hidden="true" className={color} />{label}</div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{formatCount(value)}{value !== null && <span className="ml-1 text-xs font-normal text-slate-400">{unit}</span>}</p>
        </div>)}
      </div>
      <p className="text-xs text-slate-400">접속 수는 전체 기록 기준이며 화면·채팅·AI 집계와 아래 상세 기록은 최근 접속 최대 {ACTIVITY_SAMPLE_LIMIT}명 기준이야.</p>
      {metrics.some(metric => metric.value === null) && <p role="status" className="text-xs text-amber-200">일부 통계를 불러오지 못했어. 해당 값은 —로 표시돼.</p>}
      <DashboardCharts dashboard={dashboard} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className={surface + " p-4"} aria-labelledby="activity-users-heading">
          <h2 id="activity-users-heading" className="text-sm font-semibold">사용자별 활동 <span className="ml-2 text-xs font-normal text-slate-400">{visibleUsers.length} / {users.length}명</span></h2>
          <div className="my-3 flex flex-wrap items-center gap-2">
            <label className="relative grow">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-2.5 text-slate-400" aria-hidden="true" />
              <input type="search" aria-label="닉네임 검색" placeholder="닉네임 검색" value={query}
                onChange={event => setQuery(event.target.value)} className={control + " w-full pl-8"} />
            </label>
            <select aria-label="정렬 기준" value={sort} onChange={event => setSort(event.target.value as typeof sort)} className={control}>
              <option value="latest">최근 접속순</option><option value="screenCount">화면 이용순</option><option value="chatCount">채팅 전송순</option><option value="aiCount">와기 AI 질문순</option><option value="studyCount">학습 AI 질문순</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs text-slate-300"><input type="checkbox" checked={recentOnly} onChange={event => setRecentOnly(event.target.checked)} />최근 15분</label>
          </div>
          {visibleUsers.length === 0 ? <p className="py-5 text-sm text-slate-400">{users.length ? "검색 조건에 맞는 사용자가 없어." : "이 기간에 기록된 접속이 없어."}</p> :
            <div className="max-h-[28rem] overflow-auto">
              <table className="w-full min-w-[610px] border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-[#152134] text-slate-400"><tr>
                  {["닉네임", "마지막 접속", "마지막 화면", "화면", "채팅", "와기 AI", "학습 AI"].map(name => <th key={name} scope="col" className="whitespace-nowrap px-2 py-2.5 font-medium">{name}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-slate-800">
                  {visibleUsers.map(user => <tr key={user.id} className={user.id === selected ? "bg-sky-400/10" : "hover:bg-slate-800/65"}>
                    <th scope="row" className="px-2 py-2.5 font-medium">
                      <button type="button" aria-pressed={user.id === selected} onClick={() => setSelected(user.id)}
                        className="flex items-center gap-1.5 text-left text-sky-200 hover:underline">
                        {isRecent(user) && <span aria-label="최근 15분에 접속" className="size-1.5 shrink-0 rounded-full bg-emerald-400" />}
                        {user.nickname}
                      </button>
                    </th>
                    <td className="whitespace-nowrap px-2 py-2.5 text-slate-300">{visitTime.format(user.lastVisitAt)}</td>
                    <td className="whitespace-nowrap px-2 py-2.5 text-slate-300">{user.lastScreen ? SCREEN_LABELS[user.lastScreen] : "—"}</td>
                    {[user.screenCount, user.chatCount, user.aiCount, user.studyCount].map((value, index) => <td key={index} className="px-2 py-2.5 tabular-nums text-slate-300">{formatCount(value)}</td>)}
                  </tr>)}
                </tbody>
              </table>
            </div>}
        </section>
        <section ref={detailRef} className={surface + " scroll-mt-16 space-y-3 p-4"} aria-label={active ? active.nickname + " 상세 활동" : "최근 화면 열기"}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="break-words text-sm font-semibold">{active ? active.nickname + " · 활동 타임라인" : "최근 화면 열기"}</h2>
            {active && <button type="button" className={control} onClick={() => setSelected(null)}>닫기</button>}
          </div>
          {active ? <ActivityTimeline key={active.id} id={active.id} hours={hours} refresh={refresh} /> :
            dashboard.feed.length ? <ul className="divide-y divide-slate-800">
              {dashboard.feed.map((entry, index) => <li key={entry.id + "-" + entry.at + "-" + index} className="flex flex-wrap items-center justify-between gap-1 py-2.5 text-xs">
                <span><button type="button" className="mr-2 font-medium text-sky-200 hover:underline" onClick={() => setSelected(entry.id)}>{entry.nickname}</button>{SCREEN_LABELS[entry.screen]}</span>
                <time className="tabular-nums text-slate-400" dateTime={new Date(entry.at).toISOString()}>{visitTime.format(entry.at)}</time>
              </li>)}
            </ul> : <p className="text-sm text-slate-400">기록된 화면 이용이 없어.</p>}
        </section>
      </div>
    </>}
  </section>;
}
