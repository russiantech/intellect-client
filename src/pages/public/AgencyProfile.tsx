import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { agenciesApi } from '@/services/api';
import { Spinner, CourseCard } from '@/components/shared/index';
import { usePageMeta } from '@/hooks/usePageMeta';
import { resolveImage } from '@/utils/resolveImage';

export default function AgencyProfile() {
  const { slug } = useParams<{ slug: string }>();
  const [agency, setAgency] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  usePageMeta({
    title: agency?.name,
    description: agency?.about?.slice(0, 160) || (agency ? `${agency.name} on Intellect` : undefined),
    image: agency?.logo ? resolveImage(agency.logo as string, null) ?? undefined : undefined,
    jsonLd: agency ? {
      '@context': 'https://schema.org', '@type': 'EducationalOrganization',
      name: agency.name, url: window.location.href,
      ...(agency.website && { sameAs: [agency.website] }),
    } : null,
  } as any);

  useEffect(() => {
    if (!slug) return;
    agenciesApi.get(slug).then(r => setAgency(r.data))
      .catch(e => { if (e.response?.status === 404) setNotFound(true); })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <Spinner />;
  if (notFound || !agency) return (
    <div className="text-center py-5">
      <i className="bi bi-building-x" style={{ fontSize: '3rem', opacity: 0.4 }} />
      <h4 className="mt-2">Agency not found</h4>
      <Link to="/agencies" className="btn btn-primary mt-2">Browse agencies</Link>
    </div>
  );

  return (
    <div className="fade-in">
      <div className="card p-4 mb-4">
        <div className="d-flex flex-wrap align-items-center gap-3">
          {agency.logo
            ? <img src={resolveImage(agency.logo, null) ?? undefined} alt={`${agency.name} logo`} width={72} height={72} style={{ objectFit: 'contain', borderRadius: 12 }} />
            : <div className="stat-icon purple" style={{ width: 72, height: 72, fontSize: '1.8rem' }}><i className="bi bi-building" /></div>}
          <div className="flex-grow-1" style={{ minWidth: 200 }}>
            <h1 className="fw-bold mb-1" style={{ fontSize: 'clamp(1.4rem,4vw,2rem)' }}>{agency.name}</h1>
            <div className="text-muted" style={{ fontSize: '0.85rem' }}>
              {agency.courses_count} course{agency.courses_count === 1 ? '' : 's'}
              {agency.website && <> · <a href={agency.website} target="_blank" rel="noopener noreferrer nofollow">Website <i className="bi bi-box-arrow-up-right" /></a></>}
            </div>
          </div>
        </div>
        {agency.about && <p className="mt-3 mb-0" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>{agency.about}</p>}
      </div>

      {agency.paths?.length > 0 && (
        <div className="mb-4">
          <h5 className="fw-700 mb-2">Learning paths</h5>
          <div className="d-flex flex-wrap gap-2">
            {agency.paths.map((p: any) => <Link key={p.id} to={`/paths/${p.slug}`} className="btn btn-sm btn-outline-primary">{p.title}</Link>)}
          </div>
        </div>
      )}

      <h5 className="fw-700 mb-3">Courses</h5>
      {agency.courses?.length ? (
        <div className="row g-3">
          {agency.courses.map((c: any) => <div key={c.id} className="col-12 col-sm-6 col-lg-4"><CourseCard course={c} /></div>)}
        </div>
      ) : <p className="text-muted">No published courses yet.</p>}
    </div>
  );
}
