import SignatureManager from '@/components/shared/SignatureManager';
import CertActions from '@/components/shared/CertActions';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { creatorApi } from '@/services/api';
import { Spinner, Empty, PageTitle } from '@/components/shared/index';

export default function CreatorCertificates() {
  const [certs, setCerts] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ course_id: '', email: '' });
  const [saving, setSaving] = useState(false);

  const load = () => Promise.all([creatorApi.certificates(), creatorApi.myCourses({ per_page: 100 })])
    .then(([c, m]) => { setCerts(c.data || []); setCourses(m.data.items || m.data || []); })
    .catch(() => toast.error('Failed to load certificates'))
    .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const issue = async () => {
    if (!form.course_id || !form.email.trim()) return toast.error('Choose a course and enter the student email');
    setSaving(true);
    try {
      await creatorApi.issueCertificate({ course_id: Number(form.course_id), email: form.email.trim() });
      toast.success('Certificate issued');
      setForm(p => ({ ...p, email: '' }));
      load();
    } catch (e: any) {
      const d = e.response?.data?.detail;
      toast.error(typeof d === 'string' ? d : d?.message || 'Could not issue certificate');
    } finally { setSaving(false); }
  };

  const revoke = async (id: number) => {
    if (!window.confirm('Revoke this certificate? The student will no longer be able to download it.')) return;
    try { await creatorApi.revokeCertificate(id); toast.success('Certificate revoked'); load(); }
    catch (e: any) { toast.error(e.response?.data?.detail || 'Action failed'); }
  };

  if (loading) return <Spinner />;
  return (
    <div className="fade-in">
      <PageTitle title="Certificates" subtitle="Issue certificates to students of your courses" />
      <SignatureManager />
      <div className="card p-3 p-md-4 mb-4">
        <div className="row g-2 align-items-end">
          <div className="col-md-5">
            <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Course</label>
            <select className="form-select" value={form.course_id} onChange={e => setForm(p => ({ ...p, course_id: e.target.value }))}>
              <option value="">Select a course…</option>
              {courses.map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
          <div className="col-md-5">
            <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Student email (must be enrolled)</label>
            <input type="email" className="form-control" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
          </div>
          <div className="col-md-2 d-grid">
            <button className="btn btn-primary" disabled={saving} onClick={issue}>{saving ? 'Issuing…' : 'Issue'}</button>
          </div>
        </div>
      </div>

      {certs.length === 0 ? <Empty icon="bi-award" title="No certificates issued yet" /> : (
        <div className="card"><div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead><tr><th>Student</th><th>Course</th><th className="d-none d-md-table-cell">Number</th><th>Status</th><th className="text-end" /></tr></thead>
            <tbody>
              {certs.map(c => (
                <tr key={c.id}>
                  <td>{c.student?.name || '—'}<div className="text-muted small">@{c.student?.username}</div></td>
                  <td className="small">{c.title || (c.path_id ? 'Learning path' : '—')}</td>
                  <td className="d-none d-md-table-cell small">{c.cert_number}</td>
                  <td><span className={`badge ${c.status === 'issued' ? 'bg-success' : 'bg-secondary'}`}>{c.status}</span></td>
                  <td className="text-end"><div className="d-flex gap-2 justify-content-end flex-wrap">{c.status === 'issued' && <CertActions id={c.id} number={c.cert_number} title={c.title} showShare={false} />}{c.status === 'issued' && <button className="btn btn-sm btn-outline-danger" onClick={() => revoke(c.id)}>Revoke</button>}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></div>
      )}
    </div>
  );
}
