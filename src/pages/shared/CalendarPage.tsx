import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { calendarApi, type CalendarItem } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { Modal, PageTitle, Spinner } from '@/components/shared/index';
import { apiError } from '@/utils/apiError';
import '@/styles/pages/calendar/Calendar.css';

/* ── Types & look ─────────────────────────────────────────── */
const TYPE_META: Record<string, { label: string; color: string }> = {
  class:        { label: 'Class',          color: '#5826ee' },
  live_session: { label: 'Live session',   color: '#7c3aed' },
  office_hours: { label: 'Office hours',   color: '#0ea5e9' },
  deadline:     { label: 'Deadline',       color: '#f38207' },
  exam:         { label: 'Exam',           color: '#ef4444' },
  activity:     { label: 'Activity',       color: '#22c55e' },
  announcement: { label: 'Announcement',   color: '#ec4899' },
  other:        { label: 'Other',          color: '#64748b' },
};
const FORM_TYPES = ['class', 'office_hours', 'deadline', 'exam', 'activity', 'announcement', 'other'];
const SWATCHES = ['#5826ee', '#0ea5e9', '#f38207', '#ef4444', '#22c55e', '#ec4899', '#64748b'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];            // 0 = Monday (matches the API)

const colorOf = (it: CalendarItem) => it.color || TYPE_META[it.event_type]?.color || '#5826ee';

/* ── Date helpers (all in the viewer's local time zone) ─────── */
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const mondayIndex = (d: Date) => (d.getDay() + 6) % 7;
const pad = (n: number) => String(n).padStart(2, '0');
const toLocalInput = (iso?: string | null, dateOnly = false) => {
  if (!iso) return '';
  const d = new Date(iso);
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return dateOnly ? date : `${date}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const fmtDate = (d: Date) => d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function gridRange(cursor: Date) {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const start = addDays(first, -mondayIndex(first));
  return { start, end: addDays(start, 42) };
}

function itemDays(it: CalendarItem): Date[] {
  const s = startOfDay(new Date(it.start));
  const e = it.end ? new Date(it.end) : new Date(it.start);
  let last = startOfDay(e);
  if (it.end && e.getHours() === 0 && e.getMinutes() === 0 && last > s) last = addDays(last, -1);   // ends exactly at midnight
  const out: Date[] = [];
  for (let d = s, i = 0; d <= last && i < 31; d = addDays(d, 1), i++) out.push(d);
  return out;
}

function whenText(it: CalendarItem) {
  if (it.all_day) return 'All day';
  const t = fmtTime(it.start);
  return it.end ? `${t} – ${fmtTime(it.end)}` : t;
}

function repeatText(it: CalendarItem) {
  if (it.recurrence === 'none') return '';
  const days = it.recurrence_days.length ? ` on ${it.recurrence_days.map(d => WEEKDAYS[d]).join(', ')}` : '';
  const until = it.recurrence_until ? ` until ${new Date(it.recurrence_until).toLocaleDateString()}` : '';
  const label = { daily: 'Repeats daily', weekly: 'Repeats weekly', biweekly: 'Repeats every 2 weeks', monthly: 'Repeats monthly' }[it.recurrence] || 'Repeats';
  return `${label}${days}${until}`;
}

/* ── Page ─────────────────────────────────────────────────── */
export default function CalendarPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const isInstructor = !!user && (['creator', 'tutor', 'instructor', 'admin', 'super_admin'].some(r => user.roles?.includes(r) || user.primary_role === r) || user.is_creator);
  const isStaffLive = !!user && (['creator', 'admin', 'super_admin'].some(r => user.roles?.includes(r) || user.primary_role === r) || user.is_creator);

  const [cursor, setCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [view, setView] = useState<'month' | 'agenda'>(() => (window.matchMedia?.('(max-width: 767px)').matches ? 'agenda' : 'month'));
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [courseFilter, setCourseFilter] = useState<number | ''>('');
  const [selectedDay, setSelectedDay] = useState<Date>(startOfDay(new Date()));
  const [detail, setDetail] = useState<CalendarItem | null>(null);
  const [form, setForm] = useState<{ item?: CalendarItem; day?: Date } | null>(null);

  const range = useMemo(() => gridRange(cursor), [cursor]);

  const load = useCallback(() => {
    setLoading(true);
    calendarApi.feed({ start: range.start.toISOString(), end: range.end.toISOString() })
      .then(r => { setItems(r.data?.items || []); setError(''); })
      .catch(e => setError(apiError(e, 'Could not load the calendar')))
      .finally(() => setLoading(false));
  }, [range]);
  useEffect(load, [load]);

  const courses = useMemo(() => {
    const m = new Map<number, string>();
    items.forEach(i => { if (i.course_id && i.course_title) m.set(i.course_id, i.course_title); });
    return [...m.entries()];
  }, [items]);

  const visible = useMemo(() => items.filter(i => !courseFilter || i.course_id === courseFilter), [items, courseFilter]);
  const byDay = useMemo(() => {
    const m = new Map<string, CalendarItem[]>();
    visible.forEach(it => itemDays(it).forEach(d => { const k = dayKey(d); (m.get(k) || m.set(k, []).get(k)!).push(it); }));
    return m;
  }, [visible]);

  const today = startOfDay(new Date());
  const cells = Array.from({ length: 42 }, (_, i) => addDays(range.start, i));
  const monthLabel = cursor.toLocaleDateString([], { month: 'long', year: 'numeric' });
  const shift = (n: number) => setCursor(c => new Date(c.getFullYear(), c.getMonth() + n, 1));
  const goToday = () => { setCursor(new Date(today.getFullYear(), today.getMonth(), 1)); setSelectedDay(today); };

  const open = (it: CalendarItem) => setDetail(it);

  const exportIcs = async () => {
    try {
      const r = await calendarApi.exportIcs();
      const url = URL.createObjectURL(new Blob([r.data], { type: 'text/calendar' }));
      const a = document.createElement('a'); a.href = url; a.download = 'intellect-calendar.ics'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { toast.error(apiError(e, 'Could not export the calendar')); }
  };

  const Chip = ({ it }: { it: CalendarItem }) => (
    <button className="cal-chip" style={{ ['--chip' as any]: colorOf(it) }} onClick={e => { e.stopPropagation(); open(it); }} title={it.title}>
      {!it.all_day && <span className="t">{fmtTime(it.start)}</span>}<span className="text-truncate">{it.title}</span>
    </button>
  );

  const Row = ({ it }: { it: CalendarItem }) => (
    <button className="cal-row" style={{ ['--chip' as any]: colorOf(it) }} onClick={() => open(it)}>
      <span className="bar" />
      <span className="when">{whenText(it)}</span>
      <span className="what">
        <div className="ttl">{it.title}</div>
        <div className="sub">
          {TYPE_META[it.event_type]?.label || it.event_type}{it.course_title ? ` · ${it.course_title}` : ''}{it.lesson_title ? ` · ${it.lesson_title}` : ''}{it.location ? ` · ${it.location}` : ''}
        </div>
      </span>
    </button>
  );

  const dayItems = (d: Date) => byDay.get(dayKey(d)) || [];
  const agendaDays = useMemo(() => {
    const days: Date[] = [];
    for (let d = new Date(cursor); d.getMonth() === cursor.getMonth(); d = addDays(d, 1)) days.push(new Date(d));
    return days.filter(d => (byDay.get(dayKey(d)) || []).length > 0);
  }, [cursor, byDay]);

  return (
    <div className="fade-in">
      <PageTitle title="Timetable" subtitle="Classes, live sessions, deadlines and activities in one place"
        crumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Timetable' }]} />

      <div className="cal-toolbar">
        <button className="btn btn-sm btn-outline-secondary" onClick={() => shift(-1)} aria-label="Previous month"><i className="bi bi-chevron-left" /></button>
        <button className="btn btn-sm btn-outline-secondary" onClick={goToday}>Today</button>
        <button className="btn btn-sm btn-outline-secondary" onClick={() => shift(1)} aria-label="Next month"><i className="bi bi-chevron-right" /></button>
        <div className="cal-title">{monthLabel}</div>
        <div className="cal-spacer" />
        {courses.length > 1 && (
          <select className="form-select form-select-sm" style={{ width: 'auto', maxWidth: 210 }} value={courseFilter}
            onChange={e => setCourseFilter(e.target.value ? Number(e.target.value) : '')} aria-label="Filter by course">
            <option value="">All courses</option>
            {courses.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
          </select>
        )}
        <div className="cal-seg" role="tablist">
          <button className={view === 'month' ? 'active' : ''} onClick={() => setView('month')}>Month</button>
          <button className={view === 'agenda' ? 'active' : ''} onClick={() => setView('agenda')}>Agenda</button>
        </div>
        <button className="btn btn-sm btn-outline-secondary" onClick={exportIcs} title="Download .ics for Google / Apple / Outlook"><i className="bi bi-download me-1" />Export</button>
        {isStaffLive && <Link to="/creator/live" className="btn btn-sm btn-outline-primary"><i className="bi bi-camera-video me-1" />Live class</Link>}
        {isInstructor && <button className="btn btn-sm btn-primary fw-600" onClick={() => setForm({ day: selectedDay })}><i className="bi bi-plus-lg me-1" />Add event</button>}
      </div>

      {error && <div className="alert alert-danger">{error} <button className="btn btn-sm btn-link" onClick={load}>Retry</button></div>}

      <div className="cal-card">
        {loading && <div className="p-2"><Spinner /></div>}
        {!loading && view === 'month' && (
          <>
            <div className="cal-grid">
              {WEEKDAYS.map(d => <div key={d} className="cal-dow">{d}</div>)}
              {cells.map(d => {
                const list = dayItems(d);
                const cls = ['cal-cell', d.getMonth() !== cursor.getMonth() && 'out', sameDay(d, today) && 'today', sameDay(d, selectedDay) && 'selected'].filter(Boolean).join(' ');
                return (
                  <div key={d.toISOString()} className={cls} onClick={() => setSelectedDay(d)} onDoubleClick={() => isInstructor && setForm({ day: d })}>
                    <span className="cal-daynum">{d.getDate()}</span>
                    {list.slice(0, 3).map(it => <Chip key={it.key} it={it} />)}
                    {list.length > 3 && <div className="cal-more">+{list.length - 3} more</div>}
                    {list.length > 0 && <div className="cal-dots">{list.slice(0, 6).map(it => <i key={it.key} className="cal-dot" style={{ ['--chip' as any]: colorOf(it) }} />)}</div>}
                  </div>
                );
              })}
            </div>
            <div className="cal-day-panel">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <div className="fw-700" style={{ fontSize: '.9rem' }}>{fmtDate(selectedDay)}</div>
                {isInstructor && <button className="btn btn-sm btn-outline-primary" onClick={() => setForm({ day: selectedDay })}><i className="bi bi-plus-lg me-1" />Add</button>}
              </div>
              {dayItems(selectedDay).length === 0
                ? <div className="text-muted" style={{ fontSize: '.85rem' }}>Nothing scheduled.</div>
                : dayItems(selectedDay).map(it => <Row key={it.key} it={it} />)}
            </div>
          </>
        )}
        {!loading && view === 'agenda' && (
          agendaDays.length === 0
            ? <div className="p-4 text-center text-muted"><i className="bi bi-calendar-x" style={{ fontSize: '2rem' }} /><div className="mt-2">Nothing scheduled in {monthLabel}.</div></div>
            : agendaDays.map(d => (
              <div key={d.toISOString()} className="cal-agenda-day">
                <div className={`cal-agenda-date ${sameDay(d, today) ? 'today' : ''}`}>{fmtDate(d)}{sameDay(d, today) ? ' · Today' : ''}</div>
                {dayItems(d).map(it => <Row key={it.key + d.toISOString()} it={it} />)}
              </div>
            ))
        )}
      </div>

      <div className="cal-legend">
        {Object.entries(TYPE_META).map(([k, v]) => <span key={k}><i style={{ ['--chip' as any]: v.color }} />{v.label}</span>)}
      </div>

      {detail && <DetailModal item={detail} onClose={() => setDetail(null)}
        onOpenLink={(l) => { setDetail(null); nav(l); }}
        onEdit={() => { setForm({ item: detail }); setDetail(null); }}
        onDeleted={() => { setDetail(null); load(); }} />}
      {form && createPortal(<EventForm item={form.item} day={form.day} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} isAdmin={!!user && (user.primary_role === 'admin' || user.primary_role === 'super_admin' || user.roles?.includes('creator') || !!user.is_creator)} />, document.body)}
    </div>
  );
}

/* ── Detail modal ─────────────────────────────────────────── */
function DetailModal({ item, onClose, onOpenLink, onEdit, onDeleted }: {
  item: CalendarItem; onClose: () => void; onOpenLink: (l: string) => void; onEdit: () => void; onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const start = new Date(item.start);
  const remove = async () => {
    const msg = item.recurrence !== 'none' ? 'Delete this event and every repeat of it?' : 'Delete this event?';
    if (!window.confirm(msg)) return;
    setBusy(true);
    try { await calendarApi.remove(item.id); toast.success('Event deleted'); onDeleted(); }
    catch (e) { toast.error(apiError(e, 'Delete failed')); setBusy(false); }
  };
  const meta = TYPE_META[item.event_type];
  return createPortal(
    <Modal show onClose={onClose} title={item.title}
      footer={
        <div className="d-flex flex-wrap gap-2 w-100">
          {item.can_manage && item.source === 'event' && <>
            <button className="btn btn-sm btn-outline-danger" onClick={remove} disabled={busy}><i className="bi bi-trash me-1" />Delete</button>
            <button className="btn btn-sm btn-outline-primary" onClick={onEdit}><i className="bi bi-pencil me-1" />Edit</button>
          </>}
          <div className="ms-auto d-flex gap-2">
            {item.url && <a className="btn btn-sm btn-outline-secondary" href={item.url} target="_blank" rel="noopener noreferrer"><i className="bi bi-box-arrow-up-right me-1" />Open link</a>}
            {item.link && <button className="btn btn-sm btn-primary" onClick={() => onOpenLink(item.link!)}>
              {item.source === 'session' ? 'Session details' : 'Open'}</button>}
          </div>
        </div>}>
      <div className="d-flex align-items-center gap-2 mb-3">
        <span className="badge" style={{ background: item.color || meta?.color, color: '#fff' }}>{meta?.label || item.event_type}</span>
        {item.source !== 'event' && <span className="badge bg-secondary">{item.source === 'session' ? 'Live session' : 'Due date'}</span>}
      </div>
      <div className="mb-2"><i className="bi bi-clock me-2 text-muted" />
        {fmtDate(start)} · {whenText(item)}
        {item.timezone && item.source === 'event' && item.timezone !== Intl.DateTimeFormat().resolvedOptions().timeZone &&
          <div className="text-muted ms-4" style={{ fontSize: '.75rem' }}>Set in {item.timezone}; shown in your local time.</div>}
      </div>
      {repeatText(item) && <div className="mb-2"><i className="bi bi-arrow-repeat me-2 text-muted" />{repeatText(item)}</div>}
      {item.course_title && <div className="mb-2"><i className="bi bi-book me-2 text-muted" />{item.course_title}{item.lesson_title ? ` · ${item.lesson_title}` : ''}</div>}
      {item.location && <div className="mb-2"><i className="bi bi-geo-alt me-2 text-muted" />{item.location}</div>}
      {item.description && <p className="mt-3 mb-0 text-muted" style={{ whiteSpace: 'pre-wrap', fontSize: '.9rem' }}>{item.description}</p>}
    </Modal>, document.body);
}

/* ── Create / edit form ───────────────────────────────────── */
function EventForm({ item, day, onClose, onSaved, isAdmin }: { item?: CalendarItem; day?: Date; onClose: () => void; onSaved: () => void; isAdmin: boolean }) {
  const editing = !!item;
  const base = day || new Date();
  const defStart = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 9, 0);
  const defEnd = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 10, 0);
  const [meta, setMeta] = useState<{ courses: { id: number; title: string; lessons: { id: number; title: string }[] }[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState(() => ({
    title: item?.title || '',
    description: item?.description || '',
    event_type: item?.event_type || 'class',
    all_day: item?.all_day || false,
    starts: item ? toLocalInput(item.series_starts_at || item.start, item.all_day) : toLocalInput(defStart.toISOString()),
    ends: item ? toLocalInput(item.series_ends_at || item.end, item.all_day) : toLocalInput(defEnd.toISOString()),
    location: item?.location || '',
    url: item?.url || '',
    color: item?.color || '',
    audience: item?.audience || 'enrolled',
    course_id: item?.course_id ? String(item.course_id) : '',
    lesson_id: item?.lesson_id ? String(item.lesson_id) : '',
    recurrence: item?.recurrence || 'none',
    days: item?.recurrence_days?.length ? item.recurrence_days : [mondayIndex(item ? new Date(item.series_starts_at || item.start) : defStart)],
    until: item?.recurrence_until ? toLocalInput(item.recurrence_until, true) : '',
  }));
  const set = (patch: Partial<typeof f>) => setF(p => ({ ...p, ...patch }));

  useEffect(() => { calendarApi.meta().then(r => setMeta(r.data)).catch(e => toast.error(apiError(e, 'Could not load your courses'))); }, []);
  const lessons = meta?.courses.find(c => String(c.id) === f.course_id)?.lessons || [];

  const toggleDay = (d: number) => set({ days: f.days.includes(d) ? f.days.filter(x => x !== d) : [...f.days, d].sort() });

  const save = async () => {
    if (!f.title.trim()) return toast.error('Give the event a title');
    if (f.audience === 'enrolled' && !f.course_id) return toast.error('Choose a course, or make the event public / private');
    if (!f.starts) return toast.error('Choose a start');
    let starts: Date, ends: Date | null;
    if (f.all_day) {
      starts = new Date(`${f.starts.slice(0, 10)}T00:00:00`);
      ends = new Date(`${(f.ends || f.starts).slice(0, 10)}T23:59:59`);
    } else {
      starts = new Date(f.starts); ends = f.ends ? new Date(f.ends) : null;
    }
    if (ends && ends < starts) return toast.error('The end must be after the start');
    if (f.recurrence !== 'none' && f.until && new Date(`${f.until}T23:59:59`) < starts) return toast.error('"Repeat until" must be after the start');
    if ((f.recurrence === 'weekly' || f.recurrence === 'biweekly') && f.days.length === 0) return toast.error('Pick at least one weekday');

    const payload = {
      title: f.title.trim(), description: f.description.trim() || null, event_type: f.event_type,
      starts_at: starts.toISOString(), ends_at: ends ? ends.toISOString() : null, all_day: f.all_day,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      location: f.location.trim() || null, url: f.url.trim() || null, color: f.color || null,
      audience: f.audience, course_id: f.course_id ? Number(f.course_id) : null,
      lesson_id: f.course_id && f.lesson_id ? Number(f.lesson_id) : null,
      recurrence: f.recurrence,
      recurrence_days: f.recurrence === 'weekly' || f.recurrence === 'biweekly' ? f.days : null,
      recurrence_until: f.recurrence !== 'none' && f.until ? new Date(`${f.until}T23:59:59`).toISOString() : null,
    };
    setSaving(true);
    try {
      if (editing) await calendarApi.update(item!.id, payload); else await calendarApi.create(payload);
      toast.success(editing ? 'Event updated' : 'Event added');
      onSaved();
    } catch (e) { toast.error(apiError(e, 'Could not save the event')); }
    finally { setSaving(false); }
  };

  return (
    <Modal show onClose={() => !saving && onClose()} size="lg" title={editing ? 'Edit event' : 'Add to calendar'}
      footer={<div className="d-flex gap-2 ms-auto">
        <button className="btn btn-sm btn-outline-secondary" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn btn-sm btn-primary fw-600" onClick={save} disabled={saving}>
          {saving ? <><span className="spinner-border spinner-border-sm me-1" />Saving…</> : <><i className="bi bi-check me-1" />{editing ? 'Save changes' : 'Add event'}</>}
        </button>
      </div>}>
      {editing && item!.recurrence !== 'none' && <div className="alert alert-info py-2" style={{ fontSize: '.8rem' }}>Changes apply to the whole series.</div>}
      <div className="row g-2">
        <div className="col-12 col-md-8"><label className="form-label fw-600 small mb-1">Title</label>
          <input className="form-control form-control-sm" value={f.title} maxLength={255} onChange={e => set({ title: e.target.value })} placeholder="e.g. Algebra class" /></div>
        <div className="col-12 col-md-4"><label className="form-label fw-600 small mb-1">Type</label>
          <select className="form-select form-select-sm" value={f.event_type} onChange={e => set({ event_type: e.target.value })}>
            {FORM_TYPES.map(t => <option key={t} value={t}>{TYPE_META[t].label}</option>)}</select></div>

        <div className="col-12 col-md-6"><label className="form-label fw-600 small mb-1">Course <span className="text-muted fw-400">(optional)</span></label>
          <select className="form-select form-select-sm" value={f.course_id} onChange={e => set({ course_id: e.target.value, lesson_id: '', audience: e.target.value ? f.audience : (f.audience === 'enrolled' ? 'private' : f.audience) })}>
            <option value="">No course — manual event</option>
            {(meta?.courses || []).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
        <div className="col-12 col-md-6"><label className="form-label fw-600 small mb-1">Lesson <span className="text-muted fw-400">(optional)</span></label>
          <select className="form-select form-select-sm" value={f.lesson_id} disabled={!f.course_id} onChange={e => set({ lesson_id: e.target.value })}>
            <option value="">Whole course</option>
            {lessons.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select></div>

        <div className="col-12"><label className="d-flex align-items-center gap-2 small mb-0" style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={f.all_day} onChange={e => set({ all_day: e.target.checked })} />All-day</label></div>
        <div className="col-12 col-md-6"><label className="form-label fw-600 small mb-1">Starts</label>
          <input type={f.all_day ? 'date' : 'datetime-local'} className="form-control form-control-sm" value={f.all_day ? f.starts.slice(0, 10) : f.starts} onChange={e => set({ starts: e.target.value })} /></div>
        <div className="col-12 col-md-6"><label className="form-label fw-600 small mb-1">Ends <span className="text-muted fw-400">(optional)</span></label>
          <input type={f.all_day ? 'date' : 'datetime-local'} className="form-control form-control-sm" value={f.all_day ? f.ends.slice(0, 10) : f.ends} onChange={e => set({ ends: e.target.value })} /></div>

        <div className="col-12 col-md-5"><label className="form-label fw-600 small mb-1">Repeat</label>
          <select className="form-select form-select-sm" value={f.recurrence} onChange={e => set({ recurrence: e.target.value })}>
            <option value="none">Does not repeat</option><option value="daily">Daily</option><option value="weekly">Weekly</option>
            <option value="biweekly">Every 2 weeks</option><option value="monthly">Monthly</option></select></div>
        {f.recurrence !== 'none' && <div className="col-12 col-md-7"><label className="form-label fw-600 small mb-1">Repeat until <span className="text-muted fw-400">(optional)</span></label>
          <input type="date" className="form-control form-control-sm" value={f.until} onChange={e => set({ until: e.target.value })} /></div>}
        {(f.recurrence === 'weekly' || f.recurrence === 'biweekly') && <div className="col-12">
          <label className="form-label fw-600 small mb-1">On</label>
          <div className="cal-weekdays">{WEEKDAYS.map((w, i) => <button type="button" key={w} className={f.days.includes(i) ? 'on' : ''} onClick={() => toggleDay(i)}>{w}</button>)}</div></div>}

        <div className="col-12 col-md-6"><label className="form-label fw-600 small mb-1">Location <span className="text-muted fw-400">(optional)</span></label>
          <input className="form-control form-control-sm" value={f.location} onChange={e => set({ location: e.target.value })} placeholder="Room, address or “Online”" /></div>
        <div className="col-12 col-md-6"><label className="form-label fw-600 small mb-1">Link <span className="text-muted fw-400">(optional)</span></label>
          <input className="form-control form-control-sm" value={f.url} onChange={e => set({ url: e.target.value })} placeholder="Meeting or resource URL" /></div>

        <div className="col-12 col-md-6"><label className="form-label fw-600 small mb-1">Who can see it</label>
          <select className="form-select form-select-sm" value={f.audience} onChange={e => set({ audience: e.target.value })}>
            <option value="enrolled">Students enrolled in the course</option>
            {isAdmin && <option value="public">Everyone signed in</option>}
            <option value="private">Only me</option></select></div>
        <div className="col-12 col-md-6"><label className="form-label fw-600 small mb-1">Colour</label>
          <div className="cal-swatches">
            <button type="button" className={!f.color ? 'on' : ''} style={{ ['--sw' as any]: TYPE_META[f.event_type].color }} onClick={() => set({ color: '' })} title="Default for this type" />
            {SWATCHES.map(c => <button type="button" key={c} className={f.color === c ? 'on' : ''} style={{ ['--sw' as any]: c }} onClick={() => set({ color: c })} aria-label={c} />)}
          </div></div>

        <div className="col-12"><label className="form-label fw-600 small mb-1">Notes <span className="text-muted fw-400">(optional)</span></label>
          <textarea className="form-control form-control-sm" rows={3} value={f.description} onChange={e => set({ description: e.target.value })} /></div>
      </div>
    </Modal>
  );
}
