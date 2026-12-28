import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { attendanceApi } from '@/services/api';
import { Spinner, Empty, PageTitle } from '@/components/shared/index';

const fmt = (d: string) => new Date(d).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

export default function MySessions() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    attendanceApi.mySessions().then(r => setRows(r.data || [])).catch(() => toast.error('Could not load sessions')).finally(() => setLoading(false));
  }, []);
  if (loading) return <Spinner />;
  const now = Date.now();
  const upcoming = rows.filter(s => new Date(s.end_time).getTime() >= now).reverse();
  const past = rows.filter(s => new Date(s.end_time).getTime() < now);
  const card = (s: any) => (
    <div className="col-md-6" key={s.id}><div className="card p-3 h-100">
      <div className="fw-700">{s.title}</div>
      <div className="text-muted small mb-2">{fmt(s.start_time)}</div>
      <div className="d-flex flex-wrap gap-2 mt-auto">
        {s.in_app && <Link to={`/live/${s.id}`} className="btn btn-sm btn-primary">Join</Link>}
        {!s.in_app && s.meeting_link && <a href={s.meeting_link} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-primary">Join</a>}
        {s.recording_url && <a href={s.recording_url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-secondary"><i className="bi bi-play-circle me-1" />Recording</a>}
      </div>
    </div></div>
  );
  return (
    <div className="fade-in">
      <PageTitle title="My Sessions" subtitle="Live classes you're invited to, with past recordings" />
      <h6 className="fw-700 mb-2">Upcoming</h6>
      {upcoming.length === 0 ? <Empty icon="bi-calendar3" title="Nothing scheduled" /> : <div className="row g-3 mb-4">{upcoming.map(card)}</div>}
      <h6 className="fw-700 mb-2">History</h6>
      {past.length === 0 ? <Empty icon="bi-clock-history" title="No past sessions yet" /> : <div className="row g-3">{past.map(card)}</div>}
    </div>
  );
}
