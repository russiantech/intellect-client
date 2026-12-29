/** After the start changes: keep `end` if it is still later, otherwise move it to keep the session length (default 1h). */
export function shiftEnd(oldStart: string, oldEnd: string, newStart: string): string {
  if (!newStart) return oldEnd;
  const ns = new Date(newStart).getTime();
  if (isNaN(ns)) return oldEnd;
  const os = oldStart ? new Date(oldStart).getTime() : NaN;
  const oe = oldEnd ? new Date(oldEnd).getTime() : NaN;
  const len = !isNaN(os) && !isNaN(oe) && oe > os ? oe - os : 60 * 60 * 1000; // default 1 hour
  if (!isNaN(oe) && oe > ns) return oldEnd;   // still valid: leave the end alone
  const d = new Date(ns + len);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
