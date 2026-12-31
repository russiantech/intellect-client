/**
 * First-party interest tracking for recommendations.
 * Records only what the visitor does on this site (course/path views, card clicks, searches), under a random id kept in
 * this browser. It never reads browsing history. Disabled when the browser sends Do Not Track or the visitor opts out
 * (localStorage `intellect_track_optout` = '1').
 */
import api from '@/services/api';

const ID_KEY = 'intellect_anon_id';
type Ev = { type: 'view' | 'click' | 'search' | 'like' | 'checkout'; course_id?: number; path_id?: number; category_id?: number; query?: string };

export function trackingEnabled(): boolean {
  try {
    return navigator.doNotTrack !== '1' && localStorage.getItem('intellect_track_optout') !== '1';
  } catch { return false; }
}

export function getAnonId(): string | undefined {
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '');
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch { return undefined; }
}

let queue: Ev[] = [];
let timer: number | undefined;

function flush() {
  timer = undefined;
  const events = queue.splice(0, 20);
  const anon_id = getAnonId();
  if (!events.length || !anon_id) return;
  api.post('/recommendations/track', { anon_id, events }).catch(() => {});   // tracking never surfaces errors
  if (queue.length) timer = window.setTimeout(flush, 1500);
}

export function track(ev: Ev) {
  if (!trackingEnabled()) return;
  queue.push(ev);
  if (timer === undefined) timer = window.setTimeout(flush, 2000);
}
