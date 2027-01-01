import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminApi, creatorApi } from '@/services/api';
import { Spinner, Empty, Avatar } from '@/components/shared/index';
import Pagination from '@/components/shared/Pagination';
import { ModeBadge, SourceBadge } from './ModeBadges';

type Scope = 'admin' | 'creator';
type Kind = 'courses' | 'paths';

interface Props {
  scope: Scope;
  /** Limit to a single learner (admin user page). Hides the search and shows only that person's rows. */
  userId?: number;
  perPage?: number;
}

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : '—');

/**
 * One tracker for everyone who needs to see who enrolled and how:
 * creators (own courses/paths) and admins (everything, or one learner).
 * Filters live in the URL so notification links land on the right view.
 */
export default function EnrollmentTracker({ scope, userId, perPage = 15 }: Props) {
  const [sp, setSp] = useSearchParams();
  const kind: Kind = sp.get('kind') === 'paths' || sp.get('path_id') ? 'paths' : 'courses';
  const mode = sp.get('mode') || '';
  const source = sp.get('source') || '';
  const status = sp.get('status') || '';
  const itemId = sp.get(kind === 'paths' ? 'path_id' : 'course_id') || '';
  const page = Math.max(1, Number(sp.get('page') || 1));

  const [q, setQ] = useState(sp.get('q') || '');
  const [search, setSearch] = useState(q);
  const [opts, setOpts] = useState<{ courses: any[]; paths: any[] }>({ courses: [], paths: [] });
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const update = useCallback((patch: Record<string, string | number | null>, keepPage = false) => {
    setSp(prev => {
      const n = new URLSearchParams(prev);
      Object.entries(patch).forEach(([k, v]) => (v === null || v === '' ? n.delete(k) : n.set(k, String(v))));
      if (!keepPage) n.delete('page');
      return n;
    }, { replace: true });
  }, [setSp]);

  useEffect(() => {                                   // debounce the search box
    const t = setTimeout(() => { if (search !== (sp.get('q') || '')) update({ q: search }); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    const api = scope === 'admin' ? adminApi.enrollmentOptions : creatorApi.enrollmentOptions;
    api().then((r: any) => setOpts({ courses: r.data?.courses || [], paths: r.data?.paths || [] })).catch(() => {});
  }, [scope]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    const params: Record<string, unknown> = {
      page, per_page: perPage, learning_mode: mode || undefined, source: source || undefined,
      status: status || undefined, search: sp.get('q') || undefined, user_id: userId || undefined,
      [kind === 'paths' ? 'path_id' : 'course_id']: itemId || undefined,
    };
    const call = scope === 'admin'
      ? (kind === 'paths' ? adminApi.listPathEnrollments : adminApi.listCourseEnrollments)
      : (kind === 'paths' ? creatorApi.pathEnrollments : creatorApi.courseEnrollments);
    call(params).then((r: any) => { if (live) setData(r.data); })
      .catch(() => { if (live) setData({ items: [], total: 0, pages: 0, summary: {} }); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [scope, kind, mode, source, status, itemId, page, perPage, userId, sp]);

  const items: any[] = data?.items || [];
  const sum = data?.summary || {};
  const list = kind === 'paths' ? opts.paths : opts.courses;

  const chip = (label: string, value: string, count?: number) => (
    <button key={value} className={`btn btn-sm ${mode === value ? 'btn-primary' : 'btn-outline-secondary'}`}
      onClick={() => update({ mode: value })}>
      {label}{count !== undefined && <span className="ms-1 opacity-75">({count ?? 0})</span>}
    </button>
  );

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3">
        {(['courses', 'paths'] as Kind[]).map(k => (
          <button key={k} className={`btn btn-sm ${kind === k ? 'btn-primary' : 'btn-outline-secondary'}`}
            onClick={() => update({ kind: k, course_id: null, path_id: null })}>
            <i className={`bi ${k === 'courses' ? 'bi-journal-richtext' : 'bi-signpost-split'} me-1`} />
            {k === 'courses' ? 'Courses' : 'Learning paths'}
          </button>
        ))}
      </div>

      <div className="d-flex flex-wrap gap-2 mb-3">
        {chip('All', '', sum.total)}
        {chip('Instructor-led', 'instructor_led', sum.instructor_led)}
        {chip('Self-paced', 'self_paced', sum.self_paced)}
      </div>

      <div className="row g-2 mb-3">
        {!userId && (
          <div className="col-12 col-md-4">
            <input className="form-control" placeholder="Search name, email or username" value={search}
              onChange={e => setSearch(e.target.value)} />
          </div>
        )}
        <div className="col-12 col-md-4">
          <select className="form-select" value={itemId}
            onChange={e => update({ [kind === 'paths' ? 'path_id' : 'course_id']: e.target.value })}>
            <option value="">{kind === 'paths' ? 'All learning paths' : 'All courses'}</option>
            {list.map((o: any) => <option key={o.id} value={o.id}>{o.title}</option>)}
          </select>
        </div>
        <div className="col-6 col-md-2">
          <select className="form-select" value={source} onChange={e => update({ source: e.target.value })}>
            <option value="">Any source</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
            <option value="admin">Admin assigned</option>
            {kind === 'courses' && <option value="path">Via path</option>}
          </select>
        </div>
        <div className="col-6 col-md-2">
          <select className="form-select" value={status} onChange={e => update({ status: e.target.value })}>
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="expired">Expired</option>
          </select>
        </div>
      </div>

      {loading ? <Spinner /> : items.length === 0 ? (
        <Empty icon="bi-people" title="No enrollments found" subtitle="Try adjusting your filters" />
      ) : (
        <>
          <div className="card overflow-hidden">
            <div className="table-responsive">
              <table className="table mb-0 align-middle">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>{kind === 'paths' ? 'Path' : 'Course'}</th>
                    <th>How they enrolled</th>
                    <th>Progress</th>
                    <th>Enrolled</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((e: any) => {
                    const item = kind === 'paths' ? e.path : e.course;
                    return (
                      <tr key={e.id}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <Avatar image={e.user?.image} name={e.user?.name} size={32} />
                            <div>
                              {scope === 'admin' && e.user?.id ? (
                                <Link to={`/admin/users/${e.user.id}/enrollments`} className="fw-600 text-decoration-none" style={{ fontSize: '0.875rem' }}>
                                  {e.user?.name || e.user?.username}
                                </Link>
                              ) : (
                                <div className="fw-600" style={{ fontSize: '0.875rem' }}>{e.user?.name || e.user?.username}</div>
                              )}
                              <div className="text-muted" style={{ fontSize: '0.72rem' }}>{e.user?.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="fw-600" style={{ fontSize: '0.875rem' }}>{item?.title || '—'}</div>
                          {kind === 'courses' && e.via_path && <div className="text-muted" style={{ fontSize: '0.72rem' }}>Part of a learning path</div>}
                        </td>
                        <td>
                          <div className="d-flex flex-wrap gap-1">
                            <ModeBadge mode={e.learning_mode} />
                            <SourceBadge source={e.source} />
                          </div>
                          {e.learning_mode === 'instructor_led' && e.instructor_led_since && (
                            <div className="text-muted mt-1" style={{ fontSize: '0.7rem' }}>since {fmt(e.instructor_led_since)}</div>
                          )}
                        </td>
                        <td style={{ minWidth: 120 }}>
                          <div className="d-flex align-items-center gap-2">
                            <div className="progress flex-1" style={{ height: 6, minWidth: 60 }}>
                              <div className="progress-bar" style={{ width: `${e.progress_pct || 0}%` }} />
                            </div>
                            <span className="text-muted" style={{ fontSize: '0.75rem' }}>{Math.round(e.progress_pct || 0)}%</span>
                          </div>
                        </td>
                        <td style={{ fontSize: '0.8rem' }}>{fmt(e.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="d-flex justify-content-between align-items-center mt-3 flex-wrap gap-2">
            <span className="text-muted" style={{ fontSize: '0.8rem' }}>{data?.total ?? 0} enrollment{data?.total === 1 ? '' : 's'}</span>
            <Pagination page={page} pages={data?.pages || 1} onPageChange={p => update({ page: p }, true)} ariaLabel="Enrollment pages" />
          </div>
        </>
      )}
    </div>
  );
}
