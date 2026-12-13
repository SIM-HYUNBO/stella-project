const calendarDay = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "numeric", day: "numeric" });
const shortDate = new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric" });
const clockTime = new Intl.DateTimeFormat("ko-KR", { hour: "numeric", minute: "2-digit" });

export default function ChatListTime({ timestamp }: { timestamp?: number }) {
  if (timestamp === undefined || !Number.isFinite(timestamp)) return null;

  const date = new Date(timestamp);
  const now = new Date();
  const label = calendarDay.format(date) === calendarDay.format(now)
    ? clockTime.format(date)
    : date.getFullYear() === now.getFullYear() ? shortDate.format(date) : calendarDay.format(date);
  return (
    <time dateTime={date.toISOString()} title={`${calendarDay.format(date)} ${clockTime.format(date)}`} className="ml-auto shrink-0 text-xs tabular-nums text-slate-500">
      {label}
    </time>
  );
}
