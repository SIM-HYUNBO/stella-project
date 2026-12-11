export function canAccessStudyAI(birthdate: unknown, now = Date.now()): boolean {
  if (typeof birthdate !== "string") return false;
  const parts = /^(\d{4})\s*([.-])\s*(\d{1,2})\s*\2\s*(\d{1,2})\.?$/.exec(birthdate.trim());
  if (!parts) return false;
  const [, year, , month, day] = parts;
  const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return false;

  const today = new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const cutoff = `${String(Number(today.slice(0, 4)) - 25).padStart(4, "0")}${today.slice(4)}`;
  return date > cutoff && date <= today;
}
