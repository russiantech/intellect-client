import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { usersApi } from '@/services/api';
import { PageTitle, Spinner, Avatar } from '@/components/shared/index';
import { useAuth } from '@/context/AuthContext';
import { apiError } from '@/utils/apiError';

const ROLES = ['student', 'tutor', 'creator', 'partner', 'admin', 'super_admin'];
const FLAGS: [string, string, string][] = [
  ['is_active', 'Account active', 'Turn off to pause the account; the person cannot sign in until it is restored.'],
  ['email_verified', 'Email verified', 'Marks the email address as confirmed.'],
  ['is_creator', 'Creator', 'Allows the person to apply for and publish courses.'],
  ['creator_approved', 'Creator approved', 'The creator application has been approved.'],
];

/** Admin editor for one user: profile details, roles and account switches. */
export default function AdminUserEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: me } = useAuth();
  const [u, setU] = useState<any>(null);
  const [form, setForm] = useState<any>({});
  const [roles, setRoles] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    usersApi.getUser(Number(id)).then(r => {
      const d = r.data; setU(d); setRoles(d.roles || []);
      setForm({ name: d.name || '', phone: d.phone || '', title: d.title || '', city: d.city || '', country: d.country || '', about: d.about || '',
        is_active: !!d.is_active, email_verified: !!d.email_verified, is_creator: !!d.is_creator, creator_approved: !!d.creator_approved });
    }).catch(() => setMissing(true));
  }, [id]);

  const isSuper = ((me as any)?.roles || []).includes('super_admin');
  const self = u && me && u.id === (me as any).id;
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      await usersApi.adminUpdateUser(Number(id), { ...form, roles });
      toast.success('User updated'); navigate('/admin/users');
    } catch (e) { toast.error(apiError(e, 'Could not update the user')); } finally { setSaving(false); }
  };

  if (missing) return <div className="fade-in"><PageTitle title="User not found" crumbs={[{ label: 'Admin' }, { label: 'Users', href: '/admin/users' }]} /><button className="btn btn-outline-primary" onClick={() => navigate('/admin/users')}>Back to users</button></div>;
  if (!u) return <Spinner />;

  return (
    <div className="fade-in">
      <PageTitle title="Edit User" subtitle={u.email} crumbs={[{ label: 'Admin' }, { label: 'Users', href: '/admin/users' }, { label: u.name || u.username }]} />
      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card p-4">
            <div className="d-flex align-items-center gap-3 mb-4">
              <Avatar image={u.image} name={u.name || u.username} size={56} />
              <div><div className="fw-700">{u.name || u.username}</div><div className="text-muted small">@{u.username} · joined {u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}</div></div>
            </div>
            <div className="row g-3">
              <div className="col-md-6"><label className="form-label fw-600 small">Full name</label><input className="form-control" value={form.name} onChange={e => set('name', e.target.value)} maxLength={150} /></div>
              <div className="col-md-6"><label className="form-label fw-600 small">Phone</label><input className="form-control" value={form.phone} onChange={e => set('phone', e.target.value)} /></div>
              <div className="col-md-6"><label className="form-label fw-600 small">Title</label><input className="form-control" value={form.title} onChange={e => set('title', e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label fw-600 small">City</label><input className="form-control" value={form.city} onChange={e => set('city', e.target.value)} /></div>
              <div className="col-md-3"><label className="form-label fw-600 small">Country</label><input className="form-control" value={form.country} onChange={e => set('country', e.target.value)} /></div>
              <div className="col-12"><label className="form-label fw-600 small">About</label><textarea className="form-control" rows={3} value={form.about} onChange={e => set('about', e.target.value)} /></div>
            </div>
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card p-4 mb-3">
            <div className="fw-700 mb-2">Roles</div>
            {ROLES.map(r => {
              const locked = (r === 'admin' || r === 'super_admin') && !isSuper;
              return (
                <label key={r} className="d-flex align-items-center gap-2 mb-1" style={{ opacity: locked ? 0.55 : 1 }} title={locked ? 'Only a super admin can change admin roles' : undefined}>
                  <input type="checkbox" className="form-check-input mt-0" disabled={locked} checked={roles.includes(r)}
                    onChange={e => setRoles(x => e.target.checked ? [...x, r] : x.filter(y => y !== r))} />
                  <span style={{ textTransform: 'capitalize' }}>{r.replace('_', ' ')}</span>
                </label>);
            })}
          </div>
          <div className="card p-4 mb-3">
            <div className="fw-700 mb-2">Account</div>
            {FLAGS.map(([k, label, hint]) => (
              <div key={k} className="form-check form-switch mb-2">
                <input id={k} className="form-check-input" type="checkbox" checked={!!form[k]} disabled={self && k === 'is_active'} onChange={e => set(k, e.target.checked)} />
                <label htmlFor={k} className="form-check-label fw-600 small">{label}</label>
                <div className="text-muted" style={{ fontSize: '0.72rem' }}>{hint}</div>
              </div>))}
          </div>
          <div className="d-flex gap-2">
            <button className="btn btn-primary flex-grow-1" onClick={save} disabled={saving || roles.length === 0}>{saving ? 'Saving…' : 'Save changes'}</button>
            <button className="btn btn-outline-secondary" onClick={() => navigate('/admin/users')}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
}
