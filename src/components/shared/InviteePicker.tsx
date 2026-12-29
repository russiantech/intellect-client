import { useEffect, useMemo, useState } from 'react';
import { attendanceApi } from '@/services/api';

export interface Person { id: number; name: string; username: string }
interface Props {
  courseId?: number | null;
  pathId?: number | null;
  value: Person[];
  onChange: (v: Person[]) => void;
}

/** Multi-select people picker with search and bulk select/clear. Course/path scope lists enrolled learners. */
export default function InviteePicker({ courseId, pathId, value, onChange }: Props) {
  const scoped = !!(courseId || pathId);
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Person[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const selected = useMemo(() => new Set(value.map(v => v.id)), [value]);

  useEffect(() => {
    if (!scoped && q.trim().length < 2) { setItems([]); setTotal(0); return; }
    setLoading(true);
    const t = setTimeout(() => {
      attendanceApi.invitable({ course_id: courseId || undefined, path_id: pathId || undefined, q: q.trim() || undefined, limit: 100 })
        .then(r => { setItems(r.data.items || []); setTotal(r.data.total || 0); })
        .catch(() => { setItems([]); setTotal(0); })
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q, courseId, pathId, scoped]);

  const toggle = (p: Person) => onChange(selected.has(p.id) ? value.filter(v => v.id !== p.id) : [...value, p]);
  const selectShown = () => { const have = new Set(value.map(v => v.id)); onChange([...value, ...items.filter(i => !have.has(i.id))]); };
  const allShownSelected = items.length > 0 && items.every(i => selected.has(i.id));

  return (
    <div className="border rounded p-2 bg-white">
      <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
        <input className="form-control form-control-sm" style={{ maxWidth: 260 }} placeholder={scoped ? 'Search learners…' : 'Search by name, username or email…'}
               value={q} onChange={e => setQ(e.target.value)} />
        <button type="button" className="btn btn-sm btn-outline-primary" disabled={items.length === 0 || allShownSelected} onClick={selectShown}>
          Select all{items.length ? ` (${items.length})` : ''}
        </button>
        <button type="button" className="btn btn-sm btn-outline-secondary" disabled={value.length === 0} onClick={() => onChange([])}>Clear</button>
        <span className="ms-auto small text-muted">{value.length} selected</span>
      </div>
      <div style={{ maxHeight: 200, overflowY: 'auto' }} className="border rounded">
        {loading ? <div className="p-2 small text-muted">Searching…</div>
          : items.length === 0 ? <div className="p-2 small text-muted">{scoped ? 'No enrolled learners found.' : 'Type at least 2 letters to find people.'}</div>
          : items.map(p => (
            <label key={p.id} className="d-flex align-items-center gap-2 px-2 py-1 border-bottom mb-0" style={{ cursor: 'pointer', fontSize: '0.85rem' }}>
              <input type="checkbox" className="form-check-input mt-0" checked={selected.has(p.id)} onChange={() => toggle(p)} />
              <span className="fw-600">{p.name || p.username}</span><span className="text-muted">@{p.username}</span>
            </label>))}
      </div>
      {total > items.length && <div className="small text-muted mt-1">Showing {items.length} of {total}. Refine the search to find others.</div>}
      {value.length > 0 && (
        <div className="d-flex flex-wrap gap-1 mt-2">
          {value.slice(0, 30).map(p => (
            <span key={p.id} className="badge rounded-pill bg-primary-subtle text-primary border" style={{ fontWeight: 500 }}>
              {p.name || p.username}
              <button type="button" className="btn-close ms-1" style={{ fontSize: '0.5rem' }} aria-label={`Remove ${p.name || p.username}`} onClick={() => toggle(p)} />
            </span>))}
          {value.length > 30 && <span className="small text-muted align-self-center">+{value.length - 30} more</span>}
        </div>)}
    </div>
  );
}
