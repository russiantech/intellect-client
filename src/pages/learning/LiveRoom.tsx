import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { attendanceApi } from '@/services/api';
import { Spinner } from '@/components/shared/index';
import { usePageMeta } from '@/hooks/usePageMeta';
import { apiError } from '@/utils/apiError';
import '@/styles/pages/learning/LiveRoom.css';

declare global { interface Window { JitsiMeetExternalAPI?: any } }

const ATTENDEE_BUTTONS = ['microphone', 'camera', 'desktop', 'chat', 'raisehand', 'reactions', 'participants-pane', 'tileview',
  'select-background', 'toggle-camera', 'noisesuppression', 'closedcaptions', 'settings', 'fullscreen', 'hangup'];
const HOST_BUTTONS = [...ATTENDEE_BUTTONS.slice(0, -1), 'recording', 'mute-everyone', 'mute-video-everyone', 'security', 'hangup'];

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-jitsi="${src}"]`);
    if (existing && window.JitsiMeetExternalAPI) return resolve();
    const el = document.createElement('script');
    el.src = src; el.async = true; el.dataset.jitsi = src;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error('Could not load the meeting service'));
    document.head.appendChild(el);
  });
}

/** In-app live session (Jitsi External API). Access is checked by the server before any room details are returned. */
export default function LiveRoom() {
  usePageMeta({ title: 'Live session', robots: 'noindex,nofollow' } as any);
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const [room, setRoom] = useState<any>(null);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [recUrl, setRecUrl] = useState('');
  const [savedRec, setSavedRec] = useState<string | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  const apiRef = useRef<any>(null);

  useEffect(() => {
    attendanceApi.liveRoom(Number(id)).then(r => { setRoom(r.data); setSavedRec(r.data?.recording_url || null); })
      .catch(e => setError(e.response?.status === 403 ? 'You need to be enrolled in this course to join.' : 'This live room is not available.'));
  }, [id]);

  const saveRecording = useCallback(async (url: string, silent = false) => {
    try {
      const r = await attendanceApi.saveRecording(Number(id), url);
      setSavedRec(r.data?.recording_url || url);
      if (!silent) toast.success('Recording link saved. Attendees can watch it from the session page.');
      else toast.success('Recording saved to this session');
    } catch (e) { toast.error(apiError(e, 'Could not save the recording link')); }
  }, [id]);

  // Mount the meeting once the server has told us it is embeddable
  useEffect(() => {
    if (!room?.embeddable || !holder.current || !room.external_api_url) return;
    let disposed = false;
    loadScript(room.external_api_url).then(() => {
      if (disposed || !holder.current || !window.JitsiMeetExternalAPI) return;
      const api = new window.JitsiMeetExternalAPI(room.domain, {
        roomName: room.room, parentNode: holder.current, jwt: room.jwt || undefined, width: '100%', height: '100%',
        userInfo: { displayName: room.display_name },
        configOverwrite: {
          prejoinConfig: { enabled: true }, disableDeepLinking: true, startWithAudioMuted: !room.is_moderator,
          toolbarButtons: room.is_moderator ? HOST_BUTTONS : ATTENDEE_BUTTONS,
          disableInviteFunctions: true, subject: room.title, defaultLanguage: 'en',
          // recording is a host-only action; the token also enforces this on the provider
          fileRecordingsEnabled: !!room.can_record, localRecording: { disable: false },
        },
        interfaceConfigOverwrite: { SHOW_JITSI_WATERMARK: false, SHOW_BRAND_WATERMARK: false, MOBILE_APP_PROMO: false },
      });
      apiRef.current = api;
      api.addListener('readyToClose', () => nav('/sessions'));
      if (room.is_moderator) {
        api.addListener('recordingLinkAvailable', (e: any) => { if (e?.link) saveRecording(e.link, true); });
      }
    }).catch(() => setLoadFailed(true));
    return () => { disposed = true; try { apiRef.current?.dispose(); } catch { /* already gone */ } apiRef.current = null; };
  }, [room, nav, saveRecording]);

  if (error) return (
    <div className="text-center py-5"><i className="bi bi-camera-video-off" style={{ fontSize: '3rem', opacity: 0.4 }} />
      <p className="mt-2">{error}</p><Link to="/sessions" className="btn btn-primary">Back to schedule</Link></div>
  );
  if (!room) return <Spinner />;

  // The public Jitsi server forbids embedding, and a script failure means the provider is unreachable:
  // in both cases hand the person a working route instead of a blank frame.
  if (!room.embeddable || loadFailed) {
    return (
      <div className="fade-in live-room-fallback card p-4 text-center mx-auto">
        <i className="bi bi-camera-video" style={{ fontSize: '2.5rem', color: 'var(--primary)' }} />
        <h5 className="fw-700 mt-2">{room.title}</h5>
        <p className="text-muted small mb-3">
          {loadFailed ? 'The meeting service could not be reached from here.' : 'This session opens in its own tab.'}
          {room.is_moderator && !loadFailed && ' To host inside Intellect, an administrator needs to connect a Jitsi provider (JaaS or a self-hosted server) in the server settings.'}
        </p>
        {room.url && <a className="btn btn-primary" href={room.url} target="_blank" rel="noopener noreferrer"><i className="bi bi-box-arrow-up-right me-2" />Join the session</a>}
        <Link to="/sessions" className="btn btn-link mt-1">Back to schedule</Link>
      </div>
    );
  }

  return (
    <div className="fade-in live-room">
      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <div className="min-w-0"><h5 className="fw-700 mb-0 text-truncate">{room.title}</h5>
          {room.is_moderator && <span className="badge bg-primary-light text-primary">Host</span>}</div>
        <Link to="/sessions" className="btn btn-sm btn-outline-secondary">Leave to schedule</Link>
      </div>
      <div className="card overflow-hidden live-room-frame"><div ref={holder} className="live-room-holder" /></div>
      {room.is_moderator && (
        <div className="card p-3 mt-3 live-room-rec">
          <div className="fw-600 small mb-1"><i className="bi bi-record-circle me-1 text-danger" />Recording</div>
          <p className="text-muted mb-2" style={{ fontSize: '.78rem' }}>
            Start it from the meeting toolbar. When the provider returns the link it is saved here automatically; you can also paste one.
          </p>
          {savedRec && <div className="small mb-2">Saved: <a href={savedRec} target="_blank" rel="noopener noreferrer">{savedRec}</a></div>}
          <div className="d-flex gap-2 flex-wrap">
            <input className="form-control form-control-sm flex-grow-1" style={{ minWidth: 200 }} placeholder="https://… recording link" value={recUrl} onChange={e => setRecUrl(e.target.value)} />
            <button className="btn btn-sm btn-primary" disabled={!recUrl.trim()} onClick={async () => { await saveRecording(recUrl.trim()); setRecUrl(''); }}>Save link</button>
          </div>
        </div>
      )}
    </div>
  );
}
