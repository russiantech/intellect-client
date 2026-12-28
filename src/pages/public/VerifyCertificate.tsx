import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { certificatesApi } from '@/services/api';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Spinner } from '@/components/shared/index';

export default function VerifyCertificate() {
  const { number = '' } = useParams();
  const [data, setData] = useState<any>(null);
  const [missing, setMissing] = useState(false);
  usePageMeta({ title: 'Verify certificate', description: 'Confirm that an Intellect certificate is genuine.', noindex: true } as any);
  useEffect(() => { certificatesApi.verify(number).then(r => setData(r.data)).catch(() => setMissing(true)); }, [number]);
  if (!data && !missing) return <Spinner />;
  return (
    <div className="container py-5" style={{ maxWidth: 560 }}>
      <div className="card p-4 text-center">
        {missing ? (<><i className="bi bi-x-octagon-fill text-danger" style={{ fontSize: '2.5rem' }} /><h4 className="mt-2">Certificate not found</h4>
          <p className="text-muted mb-0">We have no certificate numbered <code>{number}</code>. Check the number and try again.</p></>) : (<>
          <i className={`bi ${data.valid ? 'bi-patch-check-fill text-success' : 'bi-exclamation-octagon-fill text-warning'}`} style={{ fontSize: '2.5rem' }} />
          <h4 className="mt-2">{data.valid ? 'Genuine certificate' : 'Certificate no longer valid'}</h4>
          <dl className="text-start mt-3 mb-0">
            <dt className="small text-muted">Awarded to</dt><dd className="fw-600">{data.holder}</dd>
            <dt className="small text-muted">For</dt><dd className="fw-600">{data.title}</dd>
            <dt className="small text-muted">Issued by</dt><dd>{data.issued_by}</dd>
            <dt className="small text-muted">Date</dt><dd>{data.issued_at ? new Date(data.issued_at).toLocaleDateString('en-NG', { dateStyle: 'long' }) : '—'}</dd>
            <dt className="small text-muted">Certificate no.</dt><dd><code>{data.cert_number}</code></dd>
          </dl></>)}
        <Link to="/" className="btn btn-outline-primary mt-3">Back to Intellect</Link>
      </div>
    </div>
  );
}
