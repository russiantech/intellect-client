import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { adminApi } from '@/services/api';
import { Spinner, Empty, PageTitle, Modal } from '@/components/shared/index';

interface Category {
  id: number; title: string; description?: string | null; image?: string | null;
  icon?: string | null; slug?: string | null; sort_order: number;
  is_active: boolean; courses_count: number;
}

const EMPTY = { title: '', description: '', icon: '', image: '', sort_order: 0 };

export default function AdminCategories() {
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    adminApi.listCategories({ active_only: !showInactive })
      .then(r => setItems(r.data || []))
      .catch(() => toast.error('Failed to load categories'))
      .finally(() => setLoading(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [showInactive]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? items.filter(c => c.title.toLowerCase().includes(q)) : items;
  }, [items, search]);

  const openCreate = () => { setEditing(null); setForm({ ...EMPTY, sort_order: items.length }); setShowForm(true); };
  const openEdit = (c: Category) => {
    setEditing(c);
    setForm({ title: c.title, description: c.description || '', icon: c.icon || '', image: c.image || '', sort_order: c.sort_order ?? 0 });
    setShowForm(true);
  };

  const save = async () => {
    if (!form.title.trim()) return toast.error('Title is required');
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      icon: form.icon.trim() || undefined,
      image: form.image.trim() || undefined,
      sort_order: Number(form.sort_order) || 0,
    };
    try {
      if (editing) await adminApi.updateCategory(editing.id, payload);
      else await adminApi.createCategory(payload);
      toast.success(editing ? 'Category updated' : 'Category created');
      setShowForm(false);
      load();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Save failed');
    } finally { setSaving(false); }
  };

  const deactivate = async (c: Category) => {
    const note = c.courses_count ? ` Its ${c.courses_count} course(s) stay intact but will no longer be listed under it.` : '';
    if (!window.confirm(`Deactivate "${c.title}"?${note} You can restore it later.`)) return;
    try { await adminApi.deleteCategory(c.id); toast.success('Category deactivated'); load(); }
    catch (err: any) { toast.error(err.response?.data?.detail || 'Action failed'); }
  };

  const restore = async (c: Category) => {
    try { await adminApi.restoreCategory(c.id); toast.success('Category restored'); load(); }
    catch (err: any) { toast.error(err.response?.data?.detail || 'Action failed'); }
  };

  return (
    <div className="fade-in">
      <PageTitle title="Categories" subtitle="Organise courses and learning paths for discovery" crumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Categories' }]} />

      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <input className="form-control" style={{ maxWidth: 260 }} placeholder="Search categories…" value={search} onChange={e => setSearch(e.target.value)} />
        <div className="form-check mb-0">
          <input id="inactive" type="checkbox" className="form-check-input" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} />
          <label htmlFor="inactive" className="form-check-label" style={{ fontSize: '0.85rem' }}>Show inactive</label>
        </div>
        <button className="btn btn-primary ms-auto btn-icon-start" onClick={openCreate}><i className="bi bi-plus-lg" /> New category</button>
      </div>

      {loading ? <Spinner /> : visible.length === 0 ? (
        <Empty icon="bi-tags" title="No categories" subtitle="Create one to start grouping courses." action={{ label: 'New category', onClick: openCreate }} />
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead><tr><th>Category</th><th className="d-none d-md-table-cell">Slug</th><th>Courses</th><th className="d-none d-sm-table-cell">Order</th><th>Status</th><th className="text-end">Actions</th></tr></thead>
              <tbody>
                {visible.map(c => (
                  <tr key={c.id} className={c.is_active ? '' : 'opacity-75'}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <i className={`bi ${c.icon || 'bi-tag'} text-primary`} />
                        <div>
                          <div className="fw-600">{c.title}</div>
                          {c.description && <div className="text-muted text-truncate" style={{ fontSize: '0.75rem', maxWidth: 280 }}>{c.description}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="d-none d-md-table-cell text-muted" style={{ fontSize: '0.8rem' }}>{c.slug}</td>
                    <td>{c.courses_count}</td>
                    <td className="d-none d-sm-table-cell">{c.sort_order}</td>
                    <td><span className={`badge ${c.is_active ? 'bg-success' : 'bg-secondary'}`}>{c.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => openEdit(c)} aria-label={`Edit ${c.title}`}><i className="bi bi-pencil" /></button>
                      {c.is_active
                        ? <button className="btn btn-sm btn-outline-danger" onClick={() => deactivate(c)} aria-label={`Deactivate ${c.title}`}><i className="bi bi-trash" /></button>
                        : <button className="btn btn-sm btn-outline-success" onClick={() => restore(c)} aria-label={`Restore ${c.title}`}><i className="bi bi-arrow-counterclockwise" /></button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal show={showForm} onClose={() => setShowForm(false)} title={editing ? 'Edit category' : 'New category'}
        footer={<><button className="btn btn-outline-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="btn btn-primary" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save'}</button></>}>
        <div className="row g-3">
          <div className="col-12">
            <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Title *</label>
            <input className="form-control" maxLength={100} value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
          </div>
          <div className="col-12">
            <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Description</label>
            <textarea className="form-control" rows={3} maxLength={500} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
          </div>
          <div className="col-sm-6">
            <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Icon (bootstrap-icons class)</label>
            <input className="form-control" placeholder="bi-code-slash" value={form.icon} onChange={e => setForm(p => ({ ...p, icon: e.target.value }))} />
          </div>
          <div className="col-sm-6">
            <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Sort order</label>
            <input type="number" className="form-control" value={form.sort_order} onChange={e => setForm(p => ({ ...p, sort_order: Number(e.target.value) }))} />
          </div>
          <div className="col-12">
            <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Image URL (optional)</label>
            <input type="url" className="form-control" placeholder="https://…" value={form.image} onChange={e => setForm(p => ({ ...p, image: e.target.value }))} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
