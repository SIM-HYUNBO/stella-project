export type AppointmentContext = { kind: "dm"; peerUid: string } | { kind: "group" | "meeting"; roomId: string };
export type Attendance = "pending" | "going" | "declined";
export type Appointment = {
  title: string; date: string; startTime: string; endTime: string; location: string;
  creatorUid: string; participantUids: string[]; names: Record<string, string>;
  responses: Record<string, Attendance>; status: "open" | "cancelled";
  context: AppointmentContext; sourceUrl: string; createdAt: number;
};
export function validAppointmentId(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{10,100}$/.test(value);
}
export function appointmentInput(body: Record<string, unknown>, now: number) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const location = typeof body.location === "string" ? body.location.trim() : "";
  const { date, startTime, endTime } = body;
  if (!title || title.length > 80 || location.length > 160 || typeof date !== "string" || !/^20\d{2}-\d{2}-\d{2}$/.test(date) ||
    typeof startTime !== "string" || typeof endTime !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) || endTime <= startTime) return null;
  const [y, m, d] = date.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d || Date.parse(`${date}T${startTime}:00+09:00`) <= now) return null;
  return { title, date, startTime, endTime, location };
}
export function appointmentCalendarEvent(appointment: Appointment, id: string, uid: string) {
  return {
    userId: uid, appointmentId: id, title: appointment.title, date: appointment.date,
    startTime: appointment.startTime, endTime: appointment.endTime, location: appointment.location,
    sourceUrl: appointment.context.kind === "dm"
      ? `/avatar?open=${encodeURIComponent(appointment.names[uid === appointment.creatorUid ? appointment.context.peerUid : appointment.creatorUid])}`
      : appointment.sourceUrl,
    allDay: false, repeat: "none", color: "#0ea5e9",
  };
}
