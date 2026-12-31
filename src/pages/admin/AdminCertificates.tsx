import SignatureManager from '@/components/shared/SignatureManager';
import CertActions from '@/components/shared/CertActions';
import { useState, useEffect } from 'react';
import { adminApi } from '@/services/api';
import { Spinner, Empty, PageTitle, StatusBadge } from '@/components/shared/index';
import SimplePager from '@/components/shared/SimplePager';

export default function AdminCertificates() {
	const [certs, setCerts] = useState<any[]>([]);
	const [loading, setLoading] = useState(true);
	const [page, setPage] = useState(1);
	const [text, setText] = useState('');
	const [search, setSearch] = useState('');
	useEffect(() => { const t = setTimeout(() => { setSearch(text.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [text]);
	useEffect(() => { setLoading(true); adminApi.listCertificates({ page, per_page: 50, search: search || undefined }).then(r => setCerts(r.data || [])).finally(() => setLoading(false)); }, [page, search]);
	return <div className="fade-in"><PageTitle title="Certificates" crumbs={[{ label: 'Admin' }, { label: 'Certificates' }]} />
    <SignatureManager admin />
    <input className="form-control mb-3" style={{ maxWidth: 340 }} placeholder="Search student, email or certificate number…" value={text} onChange={e => setText(e.target.value)} />
    {loading ? <Spinner /> : certs.length === 0 ? <Empty icon="bi-award" title="No certificates issued yet" /> : <div className="card overflow-hidden"><div className="table-responsive">
        <table className="table mb-0"><thead><tr><th>Student</th><th>Course</th><th>Cert #</th><th>Issued</th><th>Status</th><th /></tr></thead>
        <tbody>
        {certs.map((c: any) => <tr key={c.id}><td><div className="fw-600" style={{ fontSize: '0.875rem' }}>{c.user?.name}
            </div><div className="text-muted" style={{ fontSize: '0.72rem' }}>{c.user?.email}</div></td><td style={{ fontSize: '0.875rem' }}>
                {c.course?.title || (c.path?.title ? `${c.path.title} (path)` : '—')}</td><td><code style={{ fontSize: '0.75rem' }}>{c.cert_number}</code></td><td style={{ fontSize: '0.8rem' }}>
                    {c.issued_at ? new Date(c.issued_at).toLocaleDateString() : '—'}</td><td><StatusBadge status={c.status} /></td><td className="text-end"><CertActions id={c.id} number={c.cert_number} title={c.course?.title || c.path?.title} showShare={false} /></td></tr>)}
        </tbody></table></div>
    </div>}
    <SimplePager page={page} count={certs.length} perPage={50} onChange={setPage} />
    </div>;
}
