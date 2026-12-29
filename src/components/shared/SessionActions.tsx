import { Link } from 'react-router-dom';

/** Join / Recording / Details buttons for a session row. Only valid absolute links are ever rendered (the API hides broken ones). */
export default function SessionActions({ s, past }: { s: any; past?: boolean }) {
  const over = past ?? (s.end_time ? new Date(s.end_time).getTime() < Date.now() : false);
  return (
    <div className="d-flex gap-2 flex-wrap">
      {!over && s.in_app && <Link to={`/live/${s.id}`} className="btn btn-sm btn-primary"><i className="bi bi-camera-video me-1" />Join</Link>}
      {!over && !s.in_app && s.meeting_link && <a href={s.meeting_link} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-primary"><i className="bi bi-camera-video me-1" />Join</a>}
      {s.recording_url && <a href={s.recording_url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-secondary"><i className="bi bi-play-circle me-1" />Recording</a>}
      <Link to={`/sessions/${s.id}`} className="btn btn-sm btn-outline-secondary">{s.can_manage ? 'Open / edit' : 'Details'}</Link>
    </div>
  );
}

export const sessionScope = (s: any) => s.course_title || (s.path_title ? `Path: ${s.path_title}` : 'Standalone session');
