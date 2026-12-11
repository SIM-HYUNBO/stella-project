export function canAccessStudyAI(birthdate: unknown, now = Date.now()): boolean {
  if (typeof birthdate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) return false;
  const parsed = new Date(`${birthdate}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== birthdate) return false;

  const today = new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const cutoff = `${String(Number(today.slice(0, 4)) - 25).padStart(4, "0")}${today.slice(4)}`;
  return birthdate > cutoff && birthdate <= today;
}
