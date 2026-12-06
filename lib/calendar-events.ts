export type CalendarRepeat = "none" | "daily" | "weekly" | "monthly" | "yearly";

// Calendar dates are local dates; never parse YYYY-MM-DD as a UTC instant.
export function eventOccursOn(event: { date: string; repeat?: CalendarRepeat }, date: string) {
  if (date < event.date) return false;
  const [y, m, d] = date.split("-").map(Number);
  const [sy, sm, sd] = event.date.split("-").map(Number);
  switch (event.repeat) {
    case "daily": return true;
    case "weekly": return new Date(y, m - 1, d).getDay() === new Date(sy, sm - 1, sd).getDay();
    case "monthly": return d === Math.min(sd, new Date(y, m, 0).getDate());
    case "yearly": return m === sm && d === Math.min(sd, new Date(y, m, 0).getDate());
    default: return date === event.date;
  }
}
