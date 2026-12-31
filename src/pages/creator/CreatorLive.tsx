import SessionActions from '@/components/shared/SessionActions';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { attendanceApi, creatorApi } from '@/services/api';
import { Spinner, Empty, PageTitle } from '@/components/shared/index';
import InviteePicker, { Person } from '@/components/shared/InviteePicker';
import { apiError } from '@/utils/apiError';

const blank = { title: '', start: '', end: '', meeting_link: '', recording_url: '', in_app: false, audience: 'enrolled', recording_visible: true };
import SearchSelect from '@/components/shared/SearchSelect';
import { shiftEnd } from '@/utils/sessionTimes';
type Scope = 'course' | 'path' | 'standalone';

export default function CreatorLive() {
  const [courses, setCourses] = useState<any[]>([]);
  const [courseId, setCourseId] = useState<number | ''>('');
  const [scope, setScope] = useState<Scope>('course');
  const [paths, setPaths] = useState<any[]>([]);
  const [pathId, setPathId] = useState<number | ''>('');
  const [sessions, setSessions] = useState<any[]>([]);
  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [invitees, setInvitees] = useState<Person[]>([]);
  const [form, setForm] = useState(blank);

  useEffect(() => {
    Promise.all([creatorApi.myCourses({ per_page: 100 }), creatorApi.plan()])
      .then(([c, p]) => { const list = c.data.items || c.data || []; setCourses(list); setPlan(p.data); if (list[0]) setCourseId(list[0].id); })
      .finally(() => setLoading(false));
    creatorApi.myPaths().then(r => { const l = (r.data || []).filter((p: any) => p.is_approved); setPaths(l); if (l[0]) setPathId(l[0].id); }).catch(() => {});
  }, []);

  const loadSessions = () => {
    const req = scope === 'course' ? (courseId ? attendanceApi.courseSchedules(Number(courseId)) : null)
      : scope === 'path' ? (pathId ? attendanceApi.pathSchedules(Number(pathId)) : null)
      : attendanceApi.mySessions();
    if (!req) { setSessions([]); return; }
    req.then(r => setSessions(scope === 'standalone' ? (r.data || []).filter((x: any) => !x.course_id && !x.path_id) : (r.data || []))).catch(() => setSessions([]));
  };
  useEffect(() => { loadSessions(); }, [scope, courseId, pathId]);

  const canHost = plan?.features?.includes('live_sessions');

  const create = async () => {
    if (scope === 'course' && !courseId) return toast.error('Pick a course');
    if (scope === 'path' && !pathId) return toast.error('Pick a path');
    if (!form.title.trim() || !form.start || !form.end) return toast.error('Title, start and end are required');
    const audience = scope === 'standalone' && form.audience === 'enrolled' ? 'all' : form.audience;
    if (audience === 'selected' && invitees.length === 0) return toast.error('Choose at least one person to invite');
    if (new Date(form.end) <= new Date(form.start)) return toast.error('End time must be after start time');
    setSaving(true);
    try {
      await attendanceApi.createSchedule({
        title: form.title.trim(),
        course_id: scope === 'course' ? Number(courseId) : undefined, path_id: scope === 'path' ? Number(pathId) : undefined,
        audience, invitee_ids: audience === 'selected' ? invitees.map(p => p.id) : [], recording_visible: form.recording_visible,
        recording_url: form.recording_url || undefined,
        start_time: new Date(form.start).toISOString(), end_time: new Date(form.end).toISOString(),
        meeting_link: form.in_app ? undefined : (form.meeting_link || undefined), in_app: form.in_app,
      });
      toast.success('Session scheduled');
      setForm(blank);
      setInvitees([]);
      loadSessions();
    } catch (e: any) {
      toast.error(e.response?.status === 402 ? 'Hosting inside Intellect needs a Pro plan' : apiError(e, 'Could not schedule session'));
    } finally { setSaving(false); }
  };

  if (loading) return <Spinner />;
  return (
    <div className="fade-in">
      <PageTitle title="Live Sessions" subtitle="Schedule classes for a course, a path, or on their own" />
      {(
        <>
          <div className="card p-3 p-md-4 mb-4">
            <div className="row g-3">
              <div className="col-md-6"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Session for</label>
                <div className="d-flex gap-2">
                  <select className="form-select" value={scope} onChange={e => { setScope(e.target.value as Scope); setForm(p => ({ ...p, audience: e.target.value === 'standalone' ? 'all' : 'enrolled' })); }}>
                    <option value="course" disabled={courses.length === 0}>A course</option><option value="path" disabled={paths.length === 0}>A learning path</option><option value="standalone">Standalone (no course)</option></select>
                  {scope === 'course' && <SearchSelect placeholder="Search your courses…" value={courseId} onChange={v => setCourseId(v === '' ? '' : Number(v))}
                    options={courses.map((c: any) => ({ value: c.id, label: c.title }))} />}
                  {scope === 'path' && <SearchSelect placeholder="Search your paths…" value={pathId} onChange={v => setPathId(v === '' ? '' : Number(v))}
                    options={paths.map((c: any) => ({ value: c.id, label: c.title }))} />}
                </div></div>
              <div className="col-md-6"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Who can join</label>
                <select className="form-select" value={form.audience} onChange={e => setForm(p => ({ ...p, audience: e.target.value }))}>
                  {scope !== 'standalone' && <option value="enrolled">Everyone enrolled in the {scope}</option>}
                  <option value="all">Open to anyone</option><option value="selected">Only people I choose</option></select></div>
              {form.audience === 'selected' && (
                <div className="col-12"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Invite people</label>
                  <InviteePicker courseId={scope === 'course' ? Number(courseId) || null : null} pathId={scope === 'path' ? Number(pathId) || null : null} value={invitees} onChange={setInvitees} /></div>
              )}
              <div className="col-md-6"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Title</label>
                <input className="form-control" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} /></div>
              <div className="col-sm-6"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Starts</label>
                <input type="datetime-local" className="form-control" value={form.start} onChange={e => setForm(p => ({ ...p, start: e.target.value, end: shiftEnd(p.start, p.end, e.target.value) }))} /></div>
              <div className="col-sm-6"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Ends</label>
                <input type="datetime-local" className="form-control" value={form.end} onChange={e => setForm(p => ({ ...p, end: e.target.value }))} /></div>
              <div className="col-12">
                <div className="form-check">
                  <input id="inapp" type="checkbox" className="form-check-input" disabled={!canHost} checked={form.in_app} onChange={e => setForm(p => ({ ...p, in_app: e.target.checked }))} />
                  <label htmlFor="inapp" className="form-check-label" style={{ fontSize: '0.85rem' }}>
                    Host inside Intellect {!canHost && <Link to="/creator/plan" className="badge bg-warning text-dark ms-1 text-decoration-none">Pro · Upgrade</Link>}
                  </label>
                </div>
              </div>
              {!form.in_app && (
                <div className="col-12"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Meeting link (Zoom, Meet…)</label>
                  <input className="form-control" placeholder="https://…" value={form.meeting_link} onChange={e => setForm(p => ({ ...p, meeting_link: e.target.value }))} /></div>
              )}
              <div className="col-md-8"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Recording link (add now or later)</label>
                <input className="form-control" placeholder="https://…" value={form.recording_url} onChange={e => setForm(p => ({ ...p, recording_url: e.target.value }))} /></div>
              <div className="col-md-4 d-flex align-items-end"><div className="form-check">
                <input id="recvis" type="checkbox" className="form-check-input" checked={form.recording_visible} onChange={e => setForm(p => ({ ...p, recording_visible: e.target.checked }))} />
                <label htmlFor="recvis" className="form-check-label" style={{ fontSize: '0.85rem' }}>Attendees can watch the recording</label></div></div>
              <div className="col-12"><button className="btn btn-primary" disabled={saving} onClick={create}>{saving ? 'Scheduling…' : 'Schedule session'}</button></div>
            </div>
          </div>
          {sessions.length === 0 ? <Empty icon="bi-calendar3" title="No sessions for this course" /> : (
            <div className="row g-3">
              {sessions.map(s => (
                <div className="col-md-6" key={s.id}><div className="card p-3 h-100">
                  <div className="fw-700">{s.title}</div>
                  <div className="text-muted small mb-2">{new Date(s.start_time).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</div>
                  <div className="mt-auto d-flex flex-column gap-2">
                    <SessionActions s={{ ...s, can_manage: true }} past={false} />
                    <Link to={`/tutor/schedules/${s.id}/attendance`} className="btn btn-sm btn-outline-secondary align-self-start">Attendance</Link>
                  </div>
                </div></div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
