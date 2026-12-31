import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { calendarApi, type CalendarItem } from '@/services/api';
import '@/styles/pages/calendar/Calendar.css';

/** Next few calendar items (events, live sessions, due dates). Hidden failures: it is a bonus widget. */
export default function UpcomingCard({ limit = 5 }: { limit?: number }) {
  const [items, setItems] = useState<CalendarItem[] | null>(null);
  const nav = useNavigate();
  useEffect(() => {
    calendarApi.upcoming(limit).then(r => setItems(r.data || [])).catch(() => setItems([]));
  }, [limit]);
  if (items === null) return null;

  return (
    <div className="mb-4">
      <div className="d-flex align-items-center justify-content-between">
        <h2 className="small-title mb-2">Upcoming</h2>
        <Link to="/calendar" className="small">Timetable</Link>
      </div>
      <div className="card p-3">
        {items.length === 0 ? (
          <div className="text-center text-muted" style={{ fontSize: '0.8rem' }}>
            <i className="bi bi-calendar-check d-block mb-2" style={{ fontSize: '1.5rem' }} />Nothing scheduled in the next few weeks.
          </div>
        ) : items.map(it => {
          const d = new Date(it.start);
          return (
            <a key={it.key} className="cal-upcoming-item" href={it.link || '/calendar'} onClick={e => { e.preventDefault(); nav(it.link || '/calendar'); }}>
              <div className="cal-upcoming-date"><b>{d.getDate()}</b><span>{d.toLocaleDateString([], { month: 'short' })}</span></div>
              <div className="min-w-0">
                <div className="fw-600 text-truncate" style={{ fontSize: '.85rem' }}>{it.title}</div>
                <div className="text-muted text-truncate" style={{ fontSize: '.72rem' }}>
                  {it.all_day ? 'All day' : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{it.course_title ? ` · ${it.course_title}` : ''}
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
