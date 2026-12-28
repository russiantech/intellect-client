import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { agenciesApi } from '@/services/api';
import { Spinner, Empty, PageTitle } from '@/components/shared/index';
import { usePageMeta } from '@/hooks/usePageMeta';
import { resolveImage } from '@/utils/resolveImage';

interface AgencyCard { name: string; slug: string; logo?: string | null; about?: string | null; courses_count: number }

export default function Agencies() {
  usePageMeta({
    title: 'Agencies & Organisations',
    description: 'Organisations and training agencies teaching on Intellect. Browse their programmes and courses.',
  });
  const [items, setItems] = useState<AgencyCard[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    agenciesApi.list({ per_page: 60 }).then(r => setItems(r.data.items || [])).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div className="fade-in">
      <PageTitle title="Agencies & Organisations" subtitle="Training partners teaching on Intellect" />
      {loading ? <Spinner /> : items.length === 0 ? (
        <Empty icon="bi-building" title="No agencies yet" subtitle="Partner organisations will appear here." />
      ) : (
        <div className="row g-3">
          {items.map(a => (
            <div key={a.slug} className="col-12 col-sm-6 col-lg-4">
              <Link to={`/agencies/${a.slug}`} className="card p-3 h-100 text-decoration-none" style={{ color: 'inherit' }}>
                <div className="d-flex align-items-center gap-3 mb-2">
                  {a.logo
                    ? <img src={resolveImage(a.logo ?? undefined, null) ?? undefined} alt="" width={48} height={48} style={{ objectFit: 'contain', borderRadius: 8 }} loading="lazy" />
                    : <div className="stat-icon purple" style={{ width: 48, height: 48 }}><i className="bi bi-building" /></div>}
                  <div className="fw-700">{a.name}</div>
                </div>
                {a.about && <p className="text-muted mb-2" style={{ fontSize: '0.8rem' }}>{a.about}</p>}
                <small className="text-primary fw-600 mt-auto">{a.courses_count} course{a.courses_count === 1 ? '' : 's'}</small>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
