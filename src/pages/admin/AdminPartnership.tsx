import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { partnershipsApi } from '@/services/api';
import { Partnership } from '@/types';
import { Spinner, Empty, PageTitle, StatusBadge, Modal } from '@/components/shared/index';

export default function AdminPartnership() {
  const [data, setData] = useState<Partnership[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({ about: '', website: '', is_public: false });
  const [saving, setSaving] = useState(false);

  const load = () => partnershipsApi.list().then(r => setData(r.data.items || [])).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const open = (p: any) => { setEditing(p); setForm({ about: p.about || '', website: p.website || '', is_public: !!p.is_public }); };

  const save = async () => {
    setSaving(true);
    try {
      await partnershipsApi.update(editing.id, { about: form.about.trim() || undefined, website: form.website.trim() || undefined, is_public: form.is_public });
      toast.success('Public profile saved');
      setEditing(null);
      load();
    } catch (e: any) {
      toast.error(e.response?.data?.detail || 'Save failed');
    } finally { setSaving(false); }
  };

  return <div className="fade-in">
    <PageTitle title="Partnerships" crumbs={[{ label: 'Admin' }, { label: 'Partnerships' }]} />
    {loading ? <Spinner /> : data.length === 0 ? <Empty icon="bi-building" title="No partnerships" /> : <div className="card overflow-hidden">
      <div className="table-responsive">
        <table className="table mb-0 align-middle">
          <thead><tr><th>Organization</th><th>Students</th><th>Status</th><th>Public page</th></tr></thead>
          <tbody>{data.map((p: any) =>
            <tr key={p.id}>
              <td><div className="fw-600">{p.org_name}</div><div className="text-muted small">{p.org_email}</div></td>
              <td>{p.active_students}</td>
              <td><StatusBadge status={p.status} /></td>
              <td className="text-nowrap">
                <span className={`badge me-2 ${p.is_public ? 'bg-success' : 'bg-secondary'}`}>{p.is_public ? 'Public' : 'Private'}</span>
                <button className="btn btn-sm btn-outline-secondary" onClick={() => open(p)}><i className="bi bi-pencil" /> Edit</button>
              </td>
            </tr>
          )}</tbody>
        </table>
      </div>
    </div>}

    <Modal show={!!editing} onClose={() => setEditing(null)} title={`Public profile — ${editing?.org_name || ''}`}
      footer={<><button className="btn btn-outline-secondary" onClick={() => setEditing(null)}>Cancel</button><button className="btn btn-primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save'}</button></>}>
      <div className="form-check form-switch mb-3">
        <input id="pub" type="checkbox" className="form-check-input" checked={form.is_public} onChange={e => setForm(p => ({ ...p, is_public: e.target.checked }))} />
        <label htmlFor="pub" className="form-check-label">Show this organisation on the public Agencies page (active partnerships only)</label>
      </div>
      <div className="mb-3"><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>About</label>
        <textarea className="form-control" rows={4} value={form.about} onChange={e => setForm(p => ({ ...p, about: e.target.value }))} /></div>
      <div><label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Website</label>
        <input className="form-control" placeholder="https://…" value={form.website} onChange={e => setForm(p => ({ ...p, website: e.target.value }))} /></div>
      <small className="text-muted d-block mt-2">Contact details, pricing and student data are never shown publicly.</small>
    </Modal>
  </div>;
}
