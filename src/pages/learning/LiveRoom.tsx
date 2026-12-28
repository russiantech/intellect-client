import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { attendanceApi } from '@/services/api';
import { Spinner } from '@/components/shared/index';
import { usePageMeta } from '@/hooks/usePageMeta';

/** In-app live session. The room link is fetched only after the server checks enrolment/staff access. */
export default function LiveRoom() {
  usePageMeta({ title: 'Live session', robots: 'noindex,nofollow' } as any);
  const { id } = useParams<{ id: string }>();
  const [room, setRoom] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    attendanceApi.liveRoom(Number(id)).then(r => setRoom(r.data))
      .catch(e => setError(e.response?.status === 403 ? 'You need to be enrolled in this course to join.' : 'This live room is not available.'));
  }, [id]);

  if (error) return (
    <div className="text-center py-5"><i className="bi bi-camera-video-off" style={{ fontSize: '3rem', opacity: 0.4 }} />
      <p className="mt-2">{error}</p><Link to="/my-schedule" className="btn btn-primary">Back to schedule</Link></div>
  );
  if (!room) return <Spinner />;

  const src = `https://${room.domain}/${room.room}#userInfo.displayName="${encodeURIComponent(room.display_name || '')}"&config.prejoinPageEnabled=true`;
  return (
    <div className="fade-in">
      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <h5 className="fw-700 mb-0">{room.title}</h5>
        <a href={room.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-secondary">Open in new tab</a>
      </div>
      <div className="card overflow-hidden" style={{ height: 'min(75dvh, 720px)' }}>
        <iframe title={room.title} src={src} allow="camera; microphone; fullscreen; display-capture; autoplay" style={{ border: 0, width: '100%', height: '100%' }} />
      </div>
    </div>
  );
}
