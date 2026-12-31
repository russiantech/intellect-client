import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { communityApi } from '@/services/api';
import { getAnonId, trackingEnabled } from '@/utils/track';

/** Learning paths that match what the person has been exploring, each with the reason it was suggested. */
export default function RecommendedPaths({ title = 'Learning paths for you', limit = 3 }: { title?: string; limit?: number }) {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    let alive = true;
    communityApi.recommendedPaths({ limit, anon_id: trackingEnabled() ? getAnonId() : undefined })
      .then(r => alive && setRows(r.data || [])).catch(() => alive && setRows([]));
    return () => { alive = false; };
  }, [limit]);
  if (rows.length === 0) return null;
  return (
    <section className="mt-4">
      <h5 className="fw-700 mb-3">{title}</h5>
      <div className="row g-3">
        {rows.map(p => (
          <div key={p.id} className="col-12 col-md-6 col-xl-4">
            <Link to={`/paths/${p.slug || p.id}`} className="card h-100 text-decoration-none" style={{ overflow: 'hidden' }}>
              {p.thumbnail && <img src={p.thumbnail} alt="" style={{ height: 130, objectFit: 'cover', width: '100%' }} loading="lazy" />}
              <div className="card-body">
                <div className="fw-700 mb-1" style={{ color: 'var(--text-primary, inherit)' }}>{p.title}</div>
                <div className="text-muted small mb-2" style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.description}</div>
                <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                  <i className="bi bi-stars me-1" />{p.reason}{p.courses_count ? ` · ${p.courses_count} course${p.courses_count > 1 ? 's' : ''}` : ''}
                </div>
              </div>
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
