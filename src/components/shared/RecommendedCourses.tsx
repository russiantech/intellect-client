import { useEffect, useState } from 'react';
import { communityApi } from '@/services/api';
import CourseCard from '@/components/shared/CourseCard';
import { getAnonId, trackingEnabled } from '@/utils/track';

/** Personalised (or "similar to this course") picks, each with the real reason it was suggested. */
export default function RecommendedCourses({ title = 'Recommended for you', similarTo, limit = 4 }: { title?: string; similarTo?: number; limit?: number }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    let alive = true;
    communityApi.recommended({ limit, similar_to: similarTo, anon_id: trackingEnabled() ? getAnonId() : undefined }).then(r => alive && setRows(r.data || [])).catch(() => alive && setRows([]));
    return () => { alive = false; };
  }, [similarTo, limit]);
  if (rows.length === 0) return null;
  return (
    <section className="mt-4">
      <h5 className="fw-700 mb-3">{title}</h5>
      <div className="row g-3">
        {rows.map(c => (
          <div key={c.id} className="col-12 col-sm-6 col-xl-3">
            <CourseCard course={c} />
            <div className="text-muted mt-1" style={{ fontSize: '0.72rem' }}><i className="bi bi-stars me-1" />{c.reason}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
