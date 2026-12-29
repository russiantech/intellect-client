import SessionActions from '@/components/shared/SessionActions';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { attendanceApi } from '@/services/api';

/** Upcoming + recent live sessions of a course, for enrolled learners and staff. */
export default function CourseLiveSessions({ courseId }: { courseId: number }) {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    attendanceApi.courseSchedules(courseId).then(r => setItems(r.data || [])).catch(() => setItems([]));
  }, [courseId]);

  const cutoff = Date.now() - 7 * 86400000;
  const shown = items.filter(s => new Date(s.end_time).getTime() > cutoff).slice(0, 6);
  if (!shown.length) return null;

  return (
    <div className="cd-section-card cd-card-pad">
      <h6><i className="bi bi-camera-video text-primary" /> Live sessions</h6>
      <div className="d-flex flex-column gap-2">
        {shown.map(s => {
          const past = new Date(s.end_time) < new Date();
          return (
            <div key={s.id} className="d-flex flex-wrap align-items-center gap-2 justify-content-between">
              <div style={{ minWidth: 0 }}>
                <div className="fw-600 text-truncate" style={{ fontSize: '0.85rem' }}>{s.title}</div>
                <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                  {new Date(s.start_time).toLocaleString('en-NG', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              <SessionActions s={s} past={past} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
