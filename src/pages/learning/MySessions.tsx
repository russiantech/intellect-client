import { useEffect, useState } from 'react';
import SessionActions, { sessionScope } from '@/components/shared/SessionActions';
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
      <div className="text-muted small">{fmt(s.start_time)}</div>
      <div className="small mb-2"><i className="bi bi-book me-1 text-primary" />{sessionScope(s)}</div>
      <div className="mt-auto"><SessionActions s={s} /></div>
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
