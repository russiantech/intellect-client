import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { coursesApi, creatorApi, pathsApi, paymentsApi } from '@/services/api';
import { Spinner, Empty, PageTitle, Modal } from '@/components/shared/index';
import { useAuth } from '@/context/AuthContext';
import { apiError } from '@/utils/apiError';
import Pagination from '@/components/shared/Pagination';

interface Opt { id: number; title: string }
type Scope = 'selected' | 'all';

/** Checklist with search + removable chips. Used for "which courses / paths does this code cover". */
function MultiPicker({ label, options, value, onChange, onQuery, empty }: {
  label: string; options: Opt[]; value: Opt[]; onChange: (v: Opt[]) => void; onQuery?: (q: string) => void; empty: string;
}) {
  const [q, setQ] = useState('');
  useEffect(() => { if (!onQuery) return; const t = setTimeout(() => onQuery(q.trim()), 250); return () => clearTimeout(t); }, [q, onQuery]);
  const chosen = useMemo(() => new Set(value.map(v => v.id)), [value]);
  const shown = useMemo(() => { const t = q.trim().toLowerCase(); return t ? options.filter(o => o.title.toLowerCase().includes(t)) : options; }, [options, q]);
  const toggle = (o: Opt) => onChange(chosen.has(o.id) ? value.filter(v => v.id !== o.id) : [...value, o]);
  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-1">
        <label className="form-label fw-600 mb-0" style={{ fontSize: '0.8rem' }}>{label} <span className="text-muted fw-400">({value.length} selected)</span></label>
        {shown.length > 0 && <button type="button" className="btn btn-link btn-sm p-0" style={{ fontSize: '0.75rem' }}
          onClick={() => onChange(shown.every(o => chosen.has(o.id)) ? value.filter(v => !shown.some(o => o.id === v.id)) : [...value, ...shown.filter(o => !chosen.has(o.id))])}>
          {shown.every(o => chosen.has(o.id)) ? 'Clear shown' : 'Select all shown'}</button>}
      </div>
      {value.length > 0 && <div className="d-flex flex-wrap gap-1 mb-2">{value.map(v => (
        <span key={v.id} className="badge bg-primary-light text-primary d-inline-flex align-items-center gap-1" style={{ maxWidth: '100%' }}>
          <span className="text-truncate" style={{ maxWidth: 200 }}>{v.title}</span>
          <button type="button" className="btn-close" style={{ fontSize: '.55rem' }} aria-label={`Remove ${v.title}`} onClick={() => toggle(v)} /></span>))}</div>}
      <input className="form-control form-control-sm mb-1" placeholder={`Search ${label.toLowerCase()}…`} value={q} onChange={e => setQ(e.target.value)} />
      <div className="border rounded" style={{ maxHeight: 170, overflowY: 'auto', background: 'var(--card-bg)' }}>
        {shown.length === 0 ? <div className="text-muted small p-2">{q ? `No match for “${q}”` : empty}</div> : shown.map(o => (
          <label key={o.id} className="d-flex align-items-center gap-2 px-2 py-1" style={{ cursor: 'pointer', fontSize: '.85rem' }}>
            <input type="checkbox" className="form-check-input mt-0" checked={chosen.has(o.id)} onChange={() => toggle(o)} />
            <span className="text-truncate">{o.title}</span></label>))}
      </div>
    </div>
  );
}

const blank = { code: '', description: '', discount_type: 'percentage', value: '10', max_uses: '', valid_from: '', valid_until: '' };
const unwrap = (r: any) => r?.data?.data ?? r?.data ?? {};
const asList = (r: any): any[] => { const d = r?.data?.data ?? r?.data; return Array.isArray(d) ? d : (d?.items || []); };

/** Discount codes. Admins manage every code (incl. site-wide); creators manage codes for their own courses and paths. */
export default function AdminDiscounts() {
  const { user } = useAuth();
  const isAdmin = ['admin', 'super_admin'].includes((user as any)?.primary_role || (user as any)?.role);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(blank);
  const [scope, setScope] = useState<Scope>('selected');
  const [courses, setCourses] = useState<Opt[]>([]);
  const [paths, setPaths] = useState<Opt[]>([]);
  const [pickC, setPickC] = useState<Opt[]>([]);
  const [pickP, setPickP] = useState<Opt[]>([]);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [totalCodes, setTotalCodes] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => { const t = setTimeout(() => { setSearch(searchText.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [searchText]);

  const load = () => {
    setLoading(true);
    paymentsApi.listDiscounts({ page, per_page: 20, search: search || undefined }).then(r => {
      const d = unwrap(r); setDiscounts(d.items || []); setPages(d.pages || 1); setTotalCodes(d.total || 0);
    }).catch(e => toast.error(apiError(e, 'Could not load discounts'))).finally(() => setLoading(false));
  };
  const loadCourses = (q?: string) => {
    const req = isAdmin ? coursesApi.list({ per_page: 30, status: 'published', search: q || undefined }) : creatorApi.myCourses({ per_page: 100 });
    req.then(r => setCourses(asList(r).map((c: any) => ({ id: c.id, title: c.title })))).catch(() => {});
  };
  const loadPaths = (q?: string) => {
    const req = isAdmin ? pathsApi.list({ per_page: 30, search: q || undefined }) : creatorApi.myPaths();
    req.then(r => setPaths(asList(r).map((p: any) => ({ id: p.id, title: p.title })))).catch(() => {});
  };
  useEffect(load, [page, search]);
  useEffect(() => { if (showModal) { loadCourses(); loadPaths(); } }, [showModal]); // eslint-disable-line

  const openEdit = (d: any) => {
    const day = (v?: string) => v ? v.slice(0, 10) : '';
    setEditingId(d.id);
    setForm({ code: d.code, description: d.description || '', discount_type: d.discount_type, value: String(d.value),
      max_uses: d.max_uses ? String(d.max_uses) : '', valid_from: day(d.valid_from), valid_until: day(d.valid_until) });
    setScope(d.applies_to === 'all' ? 'all' : 'selected');
    setPickC((d.courses || []).map((c: any) => ({ id: c.id, title: c.title || `Course #${c.id}` })));
    setPickP((d.paths || []).map((p: any) => ({ id: p.id, title: p.title || `Path #${p.id}` })));
    setShowModal(true);
  };
  const openNew = () => { setEditingId(null); setForm(blank); setScope('selected'); setPickC([]); setPickP([]); setShowModal(true); };
  const create = async () => {
    if (scope === 'selected' && pickC.length + pickP.length === 0) return toast.error('Choose at least one course or path');
    setSaving(true);
    try {
      const body = {
        code: form.code.trim(), description: form.description || undefined, discount_type: form.discount_type, value: Number(form.value),
        max_uses: form.max_uses ? Number(form.max_uses) : undefined,
        valid_from: form.valid_from ? new Date(form.valid_from).toISOString() : undefined,
        valid_until: form.valid_until ? new Date(`${form.valid_until}T23:59:59`).toISOString() : undefined,
        applies_to: scope === 'all' ? 'all' : 'selected',
        course_ids: scope === 'all' ? [] : pickC.map(c => c.id), path_ids: scope === 'all' ? [] : pickP.map(p => p.id),
      };
      if (editingId) await paymentsApi.updateDiscount(editingId, body); else await paymentsApi.createDiscount(body);
      toast.success(editingId ? 'Discount updated' : 'Discount created'); setShowModal(false); load();
    } catch (e) { toast.error(apiError(e, editingId ? 'Could not update the discount' : 'Could not create the discount')); } finally { setSaving(false); }
  };
  const remove = async (d: any) => {
    if (!window.confirm(`Delete code ${d.code}?`)) return;
    try { await paymentsApi.deleteDiscount(d.id); load(); } catch (e) { toast.error(apiError(e, 'Could not delete')); }
  };
  const target = (d: any) => d.applies_to === 'all' ? 'Everything'
    : [...(d.courses || []).map((c: any) => c.title), ...(d.paths || []).map((p: any) => `Path: ${p.title}`)].filter(Boolean).join(', ') || '—';

  return (
    <div className="fade-in">
      <PageTitle title="Discount Codes" subtitle={isAdmin ? 'Site-wide or targeted codes' : 'Codes for your courses and learning paths'}
        crumbs={[{ label: isAdmin ? 'Admin' : 'Creator' }, { label: 'Discounts' }]} />
      <div className="d-flex flex-wrap gap-2 justify-content-between mb-4">
        <input className="form-control" style={{ maxWidth: 320 }} placeholder="Search codes…" value={searchText} onChange={e => setSearchText(e.target.value)} />
        <button className="btn btn-primary btn-icon-start" onClick={openNew}><i className="bi bi-plus-circle" /> Create Code</button></div>
      {loading ? <Spinner /> : discounts.length === 0 ? <Empty icon="bi-tag" title="No discount codes" /> : (
        <div className="card overflow-hidden"><div className="table-responsive"><table className="table mb-0 align-middle">
          <thead><tr><th>Code</th><th>Value</th><th>Applies to</th><th>Uses</th><th>Expires</th><th /></tr></thead>
          <tbody>{discounts.map((d: any) => (
            <tr key={d.id}>
              <td><code className="px-2 py-1 rounded" style={{ background: 'var(--surface-2)' }}>{d.code}</code></td>
              <td className="fw-600" style={{ fontSize: '0.875rem' }}>{d.discount_type === 'percentage' ? `${d.value}%` : `₦${Number(d.value).toLocaleString()}`}</td>
              <td style={{ fontSize: '0.8rem', maxWidth: 280 }}><div className="text-truncate" title={target(d)}>{target(d)}</div>
                {(d.courses?.length + d.paths?.length) > 1 && <span className="text-muted" style={{ fontSize: '.7rem' }}>{d.courses.length} courses · {d.paths.length} paths</span>}</td>
              <td style={{ fontSize: '0.8rem' }}>{d.used_count}{d.max_uses ? `/${d.max_uses}` : ''}</td>
              <td style={{ fontSize: '0.8rem' }}>{d.valid_until ? new Date(d.valid_until).toLocaleDateString() : 'No expiry'}</td>
              <td className="text-end text-nowrap"><button className="btn btn-sm btn-outline-secondary me-1" aria-label="Edit" onClick={() => openEdit(d)}><i className="bi bi-pencil" /></button><button className="btn btn-sm btn-outline-danger" aria-label="Delete" onClick={() => remove(d)}><i className="bi bi-trash" /></button></td>
            </tr>))}</tbody></table></div></div>
      )}
      <Pagination page={page} pages={pages} onPageChange={setPage} ariaLabel="Discount pages" />
      <Modal show={showModal} onClose={() => setShowModal(false)} title={editingId ? 'Edit Discount Code' : 'Create Discount Code'} size="lg"
        footer={<div className="d-flex gap-2 ms-auto"><button className="btn btn-outline-secondary" onClick={() => setShowModal(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={create} disabled={saving || !form.code.trim()}>{saving ? <span className="spinner-border spinner-border-sm me-1" /> : null}{editingId ? 'Save changes' : 'Create'}</button></div>}>
        <div className="row g-3">
          <div className="col-sm-6"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Code</label>
            <input className="form-control" placeholder="e.g. SAVE20" value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') }))} maxLength={50} /></div>
          <div className="col-sm-6"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Description (optional)</label>
            <input className="form-control" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} maxLength={200} /></div>
          <div className="col-sm-6"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Type</label>
            <select className="form-select" value={form.discount_type} onChange={e => setForm(p => ({ ...p, discount_type: e.target.value }))}><option value="percentage">Percentage</option><option value="fixed">Fixed (₦)</option></select></div>
          <div className="col-sm-6"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Value</label>
            <input type="number" min={1} max={form.discount_type === 'percentage' ? 100 : undefined} className="form-control" value={form.value} onChange={e => setForm(p => ({ ...p, value: e.target.value }))} /></div>
          <div className="col-sm-4"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Max uses</label>
            <input type="number" min={1} className="form-control" placeholder="Unlimited" value={form.max_uses} onChange={e => setForm(p => ({ ...p, max_uses: e.target.value }))} /></div>
          <div className="col-sm-4"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Starts (optional)</label>
            <input type="date" className="form-control" value={form.valid_from} onChange={e => setForm(p => ({ ...p, valid_from: e.target.value }))} /></div>
          <div className="col-sm-4"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Expires</label>
            <input type="date" className="form-control" value={form.valid_until} onChange={e => setForm(p => ({ ...p, valid_until: e.target.value }))} /></div>
          <div className="col-12"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Applies to</label>
            <select className="form-select" value={scope} onChange={e => setScope(e.target.value as Scope)}>
              <option value="selected">Selected courses and/or paths</option>{isAdmin && <option value="all">Everything on the platform</option>}</select></div>
          {scope === 'selected' && <>
            <div className="col-md-6"><MultiPicker label="Courses" options={courses} value={pickC} onChange={setPickC} onQuery={isAdmin ? loadCourses : undefined} empty="No courses yet" /></div>
            <div className="col-md-6"><MultiPicker label="Paths" options={paths} value={pickP} onChange={setPickP} onQuery={isAdmin ? loadPaths : undefined} empty="No learning paths yet" /></div></>}
        </div>
      </Modal>
    </div>
  );
}
