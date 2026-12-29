/** Best human-readable message from an axios error (server sends `detail` and/or `message`). */
export function apiError(e: any, fallback: string): string {
  const d = e?.response?.data;
  const det = d?.detail;
  if (typeof det === 'string' && det) return det;
  if (det && typeof det === 'object' && typeof det.message === 'string') return det.message;
  if (typeof d?.message === 'string' && d.message) return d.message;
  return fallback;
}
