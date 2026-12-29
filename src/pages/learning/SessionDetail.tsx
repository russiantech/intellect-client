import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { attendanceApi } from '@/services/api';
import { Spinner, PageTitle } from '@/components/shared/index';
import InviteePicker, { Person } from '@/components/shared/InviteePicker';
import { apiError } from '@/utils/apiError';
import { shiftEnd } from '@/utils/sessionTimes';
import SessionActions, { sessionScope } from '@/components/shared/SessionActions';

const AUD: Record<string, string> = { enrolled: 'Everyone enrolled', all: 'Open to anyone', selected: 'Invited people only' };
const toLocalInput = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export default function SessionDetail() {
  const { id } = useParams();
  const [s, setS] = useState<any>(null);
  const [missing, setMissing] = useState(false);
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState<any>({});
  const [busy, setBusy] = useState(false);
  const [invitees, setInvitees] = useState<Person[]>([]);

  const load = () => attendanceApi.getSchedule(Number(id)).then(r => setS(r.data)).catch(() => setMissing(true));
  useEffect(() => { load(); }, [id]);

  const open = () => {
    setF({ title: s.title, description: s.description || '', start: toLocalInput(s.start_time), end: toLocalInput(s.end_time),
      meeting_link: s.meeting_link || '', recording_url: s.recording_url || '', audience: s.audience, recording_visible: s.recording_visible });
    setInvitees(s.invitees || []);
    setEdit(true);
  };
  const save = async () => {
    if (!f.title.trim()) return toast.error('Give the session a title');
    if (!f.start || !f.end) return toast.error('Start and end times are required');
    if (new Date(f.end) <= new Date(f.start)) return toast.error('The end time must be after the start time');
    if (f.audience === 'selected' && invitees.length === 0) return toast.error('Choose at least one person to invite');
    setBusy(true);
    try {
      const data: any = { title: f.title.trim(), description: f.description, start_time: new Date(f.start).toISOString(), end_time: new Date(f.end).toISOString(),
        meeting_link: f.meeting_link, recording_url: f.recording_url, audience: f.audience, recording_visible: f.recording_visible };
      if (f.audience === 'selected') data.invitee_ids = invitees.map(p => p.id);
      await attendanceApi.updateSchedule(s.id, data);
      toast.success('Session updated'); setEdit(false); load();
    } catch (e: any) { toast.error(apiError(e, 'Could not save')); }
    finally { setBusy(false); }
  };

  if (missing) return <div className="text-center py-5 text-muted">This session isn't available to you.</div>;
  if (!s) return <Spinner />;
  const when = `${new Date(s.start_time).toLocaleString('en-NG', { dateStyle: 'full', timeStyle: 'short' })} – ${new Date(s.end_time).toLocaleTimeString('en-NG', { timeStyle: 'short' })}`;
  return (
    <div className="fade-in" style={{ maxWidth: 820 }}>
      <PageTitle title={s.title} subtitle={sessionScope(s)} />
      <div className="card p-3 p-md-4 mb-3">
        <div className="d-flex flex-column gap-2 mb-3" style={{ fontSize: '0.9rem' }}>
          <div><i className="bi bi-calendar3 me-2 text-primary" />{when}</div>
          {s.course_title && <div><i className="bi bi-book me-2 text-primary" /><Link to={`/courses/${s.course_slug}`}>{s.course_title}</Link></div>}
          {s.path_title && <div><i className="bi bi-signpost-split me-2 text-primary" />{s.path_title}</div>}
          <div><i className="bi bi-people me-2 text-primary" />{AUD[s.audience] || s.audience}</div>
          {s.description && <p className="mb-0 text-muted" style={{ whiteSpace: 'pre-wrap' }}>{s.description}</p>}
          {s.link_invalid && s.can_manage && <div className="alert alert-warning py-2 mb-0">The saved meeting link isn't a valid web address, so it is hidden. Edit the session to fix it.</div>}
        </div>
        <SessionActions s={s} />
        {s.can_manage && (
          <div className="d-flex gap-2 mt-3 pt-3 border-top flex-wrap">
            <button className="btn btn-sm btn-primary" onClick={open}><i className="bi bi-pencil me-1" />Edit session</button>
            <Link to={`/tutor/schedules/${s.id}/attendance`} className="btn btn-sm btn-outline-primary"><i className="bi bi-check2-square me-1" />Mark attendance</Link>
          </div>
        )}
      </div>

      {edit && (
        <div className="card p-3 p-md-4">
          <div className="row g-3">
            <div className="col-12"><label className="form-label small fw-600">Title</label><input className="form-control" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></div>
            <div className="col-12"><label className="form-label small fw-600">Description</label><textarea rows={3} className="form-control" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></div>
            <div className="col-md-6"><label className="form-label small fw-600">Starts</label><input type="datetime-local" className="form-control" value={f.start} onChange={e => setF({ ...f, start: e.target.value, end: shiftEnd(f.start, f.end, e.target.value) })} /></div>
            <div className="col-md-6"><label className="form-label small fw-600">Ends</label><input type="datetime-local" className="form-control" value={f.end} onChange={e => setF({ ...f, end: e.target.value })} /></div>
            {!s.in_app && <div className="col-12"><label className="form-label small fw-600">Meeting link</label><input className="form-control" placeholder="https://meet.google.com/…" value={f.meeting_link} onChange={e => setF({ ...f, meeting_link: e.target.value })} /></div>}
            <div className="col-12"><label className="form-label small fw-600">Recording link</label><input className="form-control" placeholder="https://…" value={f.recording_url} onChange={e => setF({ ...f, recording_url: e.target.value })} /></div>
            <div className="col-md-6"><label className="form-label small fw-600">Who can join</label>
              <select className="form-select" value={f.audience} onChange={e => setF({ ...f, audience: e.target.value })}>
                {(s.course_id || s.path_id) && <option value="enrolled">Everyone enrolled</option>}<option value="all">Open to anyone</option><option value="selected">Only people I choose</option></select></div>
            <div className="col-md-6 d-flex align-items-end"><div className="form-check"><input id="rv" type="checkbox" className="form-check-input" checked={f.recording_visible} onChange={e => setF({ ...f, recording_visible: e.target.checked })} /><label htmlFor="rv" className="form-check-label small">Attendees can watch the recording</label></div></div>
            {(f.audience === 'selected') && <div className="col-12"><label className="form-label small fw-600">Invited people</label>
              <InviteePicker courseId={s.course_id} pathId={s.course_id ? null : s.path_id} value={invitees} onChange={setInvitees} /></div>}
            <div className="col-12 d-flex gap-2"><button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button><button className="btn btn-outline-secondary" onClick={() => setEdit(false)}>Cancel</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
