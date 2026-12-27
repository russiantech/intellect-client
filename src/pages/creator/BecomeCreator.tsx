import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { creatorApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { Spinner, PageTitle } from '@/components/shared/index';
import { usePageMeta } from '@/hooks/usePageMeta';

interface Req { id: number; requested_role: string; status: string; rejection_reason?: string | null; created_at: string }

/** One-step creator application, open to any signed-in user (students included). */
export default function BecomeCreator() {
  usePageMeta({ title: 'Become a Creator', robots: 'noindex,nofollow' } as any);
  const { user } = useAuth();
  const [reqs, setReqs] = useState<Req[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ motivation: '', portfolio_url: '' });

  const load = () => creatorApi.myRequests().then(r => setReqs(r.data || [])).catch(() => {}).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  if (user && (user.roles?.includes('creator') || user.roles?.includes('admin') || user.roles?.includes('super_admin'))) {
    return <Navigate to="/creator" replace />;
  }
  if (loading) return <Spinner />;

  const latest = reqs.filter(r => r.requested_role === 'creator').sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))[0];
  const pending = latest?.status === 'pending';

  const submit = async () => {
    if (form.motivation.trim().length < 20) return toast.error('Tell us a little more (at least 20 characters)');
    setSaving(true);
    try {
      await creatorApi.requestRole({
        requested_role: 'creator',
        motivation: form.motivation.trim(),
        portfolio_url: form.portfolio_url.trim() || undefined,
      });
      toast.success('Application submitted. We will notify you by email.');
      setForm({ motivation: '', portfolio_url: '' });
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Could not submit application');
    } finally { setSaving(false); }
  };

  return (
    <div className="fade-in">
      <PageTitle title="Become a Creator" subtitle="Teach what you know, build courses and earn on Intellect" />
      <div className="row g-4">
        <div className="col-lg-7">
          <div className="card p-4">
            {pending ? (
              <div className="text-center py-4">
                <div className="stat-icon yellow mx-auto mb-3" style={{ width: 64, height: 64, fontSize: '1.8rem' }}><i className="bi bi-hourglass-split" /></div>
                <h5 className="fw-700">Application under review</h5>
                <p className="text-muted mb-0" style={{ fontSize: '0.9rem' }}>We will email you as soon as it has been reviewed. Your learning is unaffected in the meantime.</p>
              </div>
            ) : (
              <>
                {latest?.status === 'rejected' && (
                  <div className="alert alert-warning" style={{ fontSize: '0.85rem' }}>
                    Your previous application was not approved{latest.rejection_reason ? `: ${latest.rejection_reason}` : '.'} You are welcome to apply again.
                  </div>
                )}
                <div className="mb-3">
                  <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>What would you like to teach? <span className="text-danger">*</span></label>
                  <textarea className="form-control" rows={5} maxLength={2000} value={form.motivation}
                    placeholder="Your expertise, the topics you plan to cover and who they are for…"
                    onChange={e => setForm(p => ({ ...p, motivation: e.target.value }))} />
                </div>
                <div className="mb-4">
                  <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Portfolio / website <span className="text-muted fw-normal">(optional)</span></label>
                  <input type="url" className="form-control" placeholder="https://…" value={form.portfolio_url}
                    onChange={e => setForm(p => ({ ...p, portfolio_url: e.target.value }))} />
                </div>
                <button className="btn btn-primary fw-600 btn-icon-start" disabled={saving} onClick={submit}>
                  <i className="bi bi-send" /> {saving ? 'Submitting…' : 'Submit application'}
                </button>
              </>
            )}
          </div>
        </div>
        <div className="col-lg-5">
          <div className="card p-4">
            <h6 className="fw-700 mb-3">Why create on Intellect</h6>
            <ul className="list-unstyled mb-3 text-muted" style={{ fontSize: '0.875rem', lineHeight: 1.9 }}>
              <li><i className="bi bi-check-circle-fill text-success me-2" />Your own public creator profile</li>
              <li><i className="bi bi-check-circle-fill text-success me-2" />Course studio with video, quizzes and projects</li>
              <li><i className="bi bi-check-circle-fill text-success me-2" />Paid courses with earnings dashboard</li>
              <li><i className="bi bi-check-circle-fill text-success me-2" />Keep learning with the same account</li>
            </ul>
            <small className="text-muted">Add your bio, skills and projects first so reviewers see your best work: <Link to="/profile/edit">edit profile</Link>.</small>
          </div>
        </div>
      </div>
    </div>
  );
}
