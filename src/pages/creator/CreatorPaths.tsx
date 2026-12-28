import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { creatorApi, coursesApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { Spinner, Empty, PageTitle } from '@/components/shared/index';

const errMsg = (e: any, fb: string) => { const d = e.response?.data?.detail; return typeof d === 'string' ? d : fb; };
const isPlanError = (e: any) => e.response?.status === 402;

export default function CreatorPaths() {
  const [paths, setPaths] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
  const isAdmin = !!user && ((user as any).roles || []).some((r: string) => r === 'admin' || r === 'super_admin');
  const [collab, setCollab] = useState<{ incoming: any[]; outgoing: any[] }>({ incoming: [], outgoing: [] });
  const [collabFor, setCollabFor] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<any[]>([]);
  const [form, setForm] = useState<{ title: string; description: string; fee: number; course_ids: number[] }>({ title: '', description: '', fee: 0, course_ids: [] });

  const load = () => Promise.all([creatorApi.myPaths(), creatorApi.myCourses({ per_page: 100 })])
    .then(([p, c]) => { setPaths(p.data || []); setCourses(c.data.items || c.data || []); })
    .catch(e => { if (isPlanError(e)) setLocked(true); else toast.error('Failed to load paths'); })
    .finally(() => setLoading(false));
  const loadCollab = () => creatorApi.collab().then(r => setCollab(r.data)).catch(() => {});
  useEffect(() => { load(); loadCollab(); }, []);
  useEffect(() => {
    if (collabFor === null || q.trim().length < 2) { setFound([]); return; }
    const t = setTimeout(() => coursesApi.list({ search: q.trim(), per_page: 6 })
      .then(r => setFound(r.data.items || r.data || [])).catch(() => setFound([])), 300);
    return () => clearTimeout(t);
  }, [q, collabFor]);

  const setActive = async (p: any, active: boolean) => {
    try { await creatorApi.updatePath(p.id, { is_active: active }); toast.success(active ? 'Path enabled' : 'Path disabled'); load(); }
    catch (e: any) { toast.error(errMsg(e, 'Could not update path')); }
  };
  const approve = async (p: any, ok: boolean) => {
    try { await creatorApi.setPathApproval(p.id, ok); toast.success(ok ? 'Approved' : 'Approval revoked'); load(); }
    catch (e: any) { toast.error(errMsg(e, 'Failed')); }
  };
  const askCollab = async (pathId: number, courseId: number) => {
    try { await creatorApi.requestCollab(pathId, courseId); toast.success('Request sent to the course owner'); setCollabFor(null); setQ(''); load(); loadCollab(); }
    catch (e: any) { toast.error(errMsg(e, 'Could not send request')); }
  };
  const decide = async (id: number, ok: boolean) => {
    try { await creatorApi.decideCollab(id, ok); toast.success(ok ? 'Course added to the path' : 'Request declined'); load(); loadCollab(); }
    catch (e: any) { toast.error(errMsg(e, 'Failed')); }
  };

  const toggle = (id: number) => setForm(p => ({ ...p, course_ids: p.course_ids.includes(id) ? p.course_ids.filter(x => x !== id) : [...p.course_ids, id] }));

  const create = async () => {
    if (form.title.trim().length < 3) return toast.error('Give the path a title');
    if (form.course_ids.length === 0) return toast.error('Pick at least one course');
    setSaving(true);
    try {
      await creatorApi.createPath({ ...form, title: form.title.trim() });
      toast.success('Path submitted for review');
      setForm({ title: '', description: '', fee: 0, course_ids: [] });
      load();
    } catch (e: any) {
      if (isPlanError(e)) setLocked(true);
      else { const d = e.response?.data?.detail; toast.error(typeof d === 'string' ? d : 'Could not create path'); }
    } finally { setSaving(false); }
  };

  if (loading) return <Spinner />;
  if (locked) return (
    <div className="fade-in">
      <PageTitle title="Learning Paths" subtitle="Bundle your courses into a guided programme" />
      <div className="card p-4 p-md-5 text-center">
        <div className="stat-icon purple mx-auto mb-3" style={{ width: 64, height: 64, fontSize: '1.8rem' }}><i className="bi bi-lock" /></div>
        <h5 className="fw-700">Learning paths are a premium feature</h5>
        <p className="text-muted mx-auto" style={{ maxWidth: 460, fontSize: '0.9rem' }}>
          Available on the Organisation plan for established creators and agencies. Contact us to upgrade your account.
        </p>
        <Link to="/about" className="btn btn-primary mx-auto">Talk to us</Link>
      </div>
    </div>
  );

  return (
    <div className="fade-in">
      <PageTitle title="Learning Paths" subtitle="New paths are reviewed by our team before going live" />
      <div className="card p-3 p-md-4 mb-4">
        <div className="row g-3">
          <div className="col-md-8"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Title</label>
            <input className="form-control" maxLength={255} value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} /></div>
          <div className="col-md-4"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Price (₦, 0 = free)</label>
            <input type="number" min={0} className="form-control" value={form.fee} onChange={e => setForm(p => ({ ...p, fee: Number(e.target.value) }))} /></div>
          <div className="col-12"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Description</label>
            <textarea className="form-control" rows={3} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} /></div>
          <div className="col-12">
            <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Courses in this path (yours only)</label>
            <div className="d-flex flex-wrap gap-2">
              {courses.length === 0 && <span className="text-muted small">Create a course first.</span>}
              {courses.map((c: any) => (
                <button type="button" key={c.id} onClick={() => toggle(c.id)}
                  className={`btn btn-sm ${form.course_ids.includes(c.id) ? 'btn-primary' : 'btn-outline-secondary'}`}>{c.title}</button>
              ))}
            </div>
          </div>
          <div className="col-12"><button className="btn btn-primary" disabled={saving} onClick={create}>{saving ? 'Submitting…' : 'Submit path'}</button></div>
        </div>
      </div>
      {collab.incoming.filter(r => r.status === 'pending').length > 0 && (
        <div className="card p-3 mb-4">
          <div className="fw-700 mb-2">Collaboration requests for your courses</div>
          {collab.incoming.filter(r => r.status === 'pending').map(r => (
            <div key={r.id} className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 border-top">
              <span style={{ fontSize: '0.875rem' }}>Add <b>{r.course.title}</b> to the path <b>{r.path.title}</b></span>
              <span className="d-flex gap-2">
                <button className="btn btn-sm btn-primary" onClick={() => decide(r.id, true)}>Approve</button>
                <button className="btn btn-sm btn-outline-secondary" onClick={() => decide(r.id, false)}>Decline</button>
              </span>
            </div>
          ))}
        </div>
      )}
      {paths.length === 0 ? <Empty icon="bi-signpost-split" title="No paths yet" /> : (
        <div className="row g-3">
          {paths.map(p => {
            const pending = collab.outgoing.filter(r => r.path.id === p.id && r.status === 'pending');
            return (
            <div className="col-md-6" key={p.id}><div className="card p-3 h-100">
              <div className="d-flex justify-content-between gap-2"><div className="fw-700">{p.title}</div>
                <span className={`badge ${p.is_active ? 'bg-success' : p.is_approved ? 'bg-secondary' : 'bg-warning text-dark'}`}>
                  {p.is_active ? 'Live' : p.is_approved ? 'Disabled' : 'In review'}</span></div>
              <div className="text-muted small mt-1">
                {p.courses.length} course{p.courses.length === 1 ? '' : 's'} · {p.enrollments ?? 0} enrolled · you earn {p.creator_pct}% of each sale
              </div>
              <ul className="small mt-2 mb-2 ps-3">
                {p.courses.map((c: any) => <li key={c.id}>{c.title}{c.collaborative && <span className="badge bg-info text-dark ms-2">collab</span>}</li>)}
                {pending.map(r => <li key={`r${r.id}`} className="text-muted">{r.course.title} <em>(awaiting owner)</em></li>)}
              </ul>
              <div className="d-flex flex-wrap gap-2 mt-auto">
                {p.is_approved && (
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => setActive(p, !p.is_active)}>
                    {p.is_active ? 'Disable' : 'Enable'}</button>
                )}
                <button className="btn btn-sm btn-outline-primary" onClick={() => { setCollabFor(collabFor === p.id ? null : p.id); setQ(''); }}>
                  <i className="bi bi-people me-1" />Add a collaborator's course</button>
                {isAdmin && <button className="btn btn-sm btn-outline-success" onClick={() => approve(p, !p.is_approved)}>{p.is_approved ? 'Revoke approval' : 'Approve'}</button>}
              </div>
              {collabFor === p.id && (
                <div className="mt-2">
                  <input className="form-control form-control-sm" placeholder="Search published courses…" value={q} onChange={e => setQ(e.target.value)} />
                  {found.map((c: any) => (
                    <div key={c.id} className="d-flex justify-content-between align-items-center gap-2 py-1 small">
                      <span className="text-truncate">{c.title}</span>
                      <button className="btn btn-sm btn-primary" onClick={() => askCollab(p.id, c.id)}>Request</button>
                    </div>
                  ))}
                </div>
              )}
            </div></div>
          );})}
        </div>
      )}
    </div>
  );
}
