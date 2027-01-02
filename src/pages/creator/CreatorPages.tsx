import { useState, useEffect } from 'react';
import { money } from '@/utils/money';
import { Link } from 'react-router-dom';
import { creatorApi } from '@/services/api';
import { Spinner, Empty, PageTitle, StatusBadge, Avatar } from '@/components/shared/index';
import Pagination from '@/components/shared/Pagination';
import { useClientList } from '@/hooks/useClientList';
import { PurchaseBadge } from '@/components/enrollments/ModeBadges';

export function CreatorCourses() {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { creatorApi.myCourses().then(r => setCourses(r.data.items || [])).finally(() => setLoading(false)); }, []);
  const list = useClientList(courses, (c: any) => `${c.title} ${c.status}`);
  return (
    <div className="fade-in">
      <PageTitle title="My Courses" crumbs={[{ label: 'Creator', href: '/creator' }, { label: 'Courses' }]} />
      <div className="d-flex flex-wrap gap-2 justify-content-between mb-4">
        <input className="form-control" style={{ maxWidth: 320 }} placeholder="Search your courses…" value={list.input} onChange={e => list.setInput(e.target.value)} />
        <Link to="/creator/courses/new" className="btn btn-primary btn-icon-start"><i className="bi bi-plus-circle" /> Create Course</Link>
      </div>
      {loading ? <Spinner /> : courses.length === 0 ? (
        <Empty icon="bi-journal-richtext" title="No courses yet" 
        subtitle="Start creating your first course to share your knowledge." 
        action={{ label: 'Create Course', href: '/creator/courses/new', onClick: () => {} }} />
      ) : (
        <div className="card overflow-hidden">
          <table className="table mb-0">
            <thead><tr><th>Course</th><th>Status</th><th>Price</th><th>Enrolled</th><th>Earnings</th><th>Actions</th></tr></thead>
            <tbody>
              {list.view.map((c: any) => (
                <tr key={c.id}>
                  <td>
                    <div className="fw-600" style={{ fontSize: '0.875rem' }}>{c.title}</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>{c.created_at ? new Date(c.created_at).toLocaleDateString() : ''}</div>
                  </td>
                  <td><StatusBadge status={c.status} /></td>
                  <td style={{ fontSize: '0.875rem' }}>{c.fee > 0 ? `${money(Number(c.fee), c.currency)}` : <span className="text-success">Free</span>}</td>
                  <td style={{ fontSize: '0.875rem' }}>{c.enrollments}</td>
                  <td style={{ fontSize: '0.875rem' }}>{money(c.earnings || 0, c.currency)}</td>
                  <td>
                    <div className="d-flex gap-1">
                      <Link to={`/creator/courses/${c.id}/edit`} className="btn btn-sm btn-outline-primary"><i className="bi bi-pencil" /></Link>
                      <Link to={`/courses/${c.slug}`} className="btn btn-sm btn-outline-secondary"><i className="bi bi-eye" /></Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={list.page} pages={list.pages} onPageChange={list.setPage} ariaLabel="Course pages" />
    </div>
  );
}

export function CreatorStudents() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { creatorApi.students().then(r => setStudents(r.data || [])).finally(() => setLoading(false)); }, []);
  const list = useClientList(students, (s: any) => `${s.student?.name || ''} ${s.student?.email || ''} ${s.course?.title || ''}`);
  return (
    <div className="fade-in">
      <PageTitle title="My Students" subtitle={`${students.length} enrolled students across all your courses`} />
      {students.length > 0 && <input className="form-control mb-3" style={{ maxWidth: 320 }} placeholder="Search students or courses…" value={list.input} onChange={e => list.setInput(e.target.value)} />}
      {loading ? <Spinner /> : students.length === 0 ? <Empty icon="bi-people" title="No students yet" subtitle="Students who enroll in your courses will appear here." /> : (
        <div className="card overflow-hidden">
          <table className="table mb-0">
            <thead><tr><th>Student</th><th>Course</th><th>Progress</th><th>Enrolled</th></tr></thead>
            <tbody>
              {list.view.map((s: any, i: number) => (
                <tr key={i}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <Avatar image={s.student?.image} name={s.student?.name} size={32} />
                      <div>
                        <div className="fw-600" style={{ fontSize: '0.8rem' }}>{s.student?.name}</div>
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>{s.student?.email}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ fontSize: '0.8rem' }}>{s.course?.title}</td>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <div className="progress" style={{ width: 80, height: 6 }}>
                        <div className="progress-bar" style={{ width: `${s.progress_pct || 0}%` }} />
                      </div>
                      <span style={{ fontSize: '0.72rem' }}>{s.progress_pct || 0}%</span>
                    </div>
                  </td>
                  <td style={{ fontSize: '0.8rem' }}>{s.enrolled_at ? new Date(s.enrolled_at).toLocaleDateString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={list.page} pages={list.pages} onPageChange={list.setPage} ariaLabel="Student pages" />
    </div>
  );
}

const PURCHASE_TYPES: [string, string][] = [
  ['enrolment_self_paced', 'Self-paced only'],
  ['enrolment_instructor_led', 'Enrolment + instructor-led'],
  ['instructor_led_upgrade', 'Instructor-led added later'],
  ['unrecorded', 'Mode not recorded'],
];

export function EarningsPanel() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState('');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => { const t = setTimeout(() => { setSearch(text.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [text]);
  useEffect(() => {
    setLoading(true);
    creatorApi.earnings({ page, per_page: 20, purchase_type: kind || undefined, search: search || undefined })
      .then(r => setData(r.data)).finally(() => setLoading(false));
  }, [page, kind, search]);
  const sum = data?.summary || {};
  const filtered = !!(kind || search);
  return (
    <div className="fade-in">
      {!data && loading ? <Spinner /> : !data ? null : (
        <>
          <div className="row g-3 mb-4">
            <div className="col-6 col-md-3">
              <div className="card p-3 text-center">
                <div className="fw-700 fs-4 text-primary">{money(data.total || 0)}</div>
                <div className="text-muted small">Total Earnings</div>
              </div>
            </div>
            {PURCHASE_TYPES.filter(([k]) => sum[k]).map(([k, l]) => (
              <div className="col-6 col-md-3" key={k}>
                <div className="card p-3 text-center">
                  <div className="fw-700 fs-5">{sum[k].count}</div>
                  <div className="text-muted small">{l}</div>
                  <div className="text-success small fw-600">{money(sum[k].creator_amount || 0)}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="d-flex flex-wrap gap-2 mb-3">
            <input className="form-control" style={{ maxWidth: 280 }} placeholder="Search by course or path…" value={text} onChange={e => setText(e.target.value)} />
            <select className="form-select" style={{ width: 'auto', minWidth: 220 }} value={kind} onChange={e => { setKind(e.target.value); setPage(1); }}>
              <option value="">All purchase types</option>
              {PURCHASE_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          {data.payments?.length === 0 ? <Empty icon="bi-currency-dollar" title={filtered ? 'No matching sales' : 'No earnings yet'} subtitle={filtered ? 'Try adjusting your filters.' : 'Earnings from paid course enrollments will appear here.'} /> : (
            <div className="card overflow-hidden">
              <div className="table-responsive">
              <table className="table mb-0">
                <thead><tr><th>Course</th><th>What was paid for</th><th>Amount</th><th>Instructor-led part</th><th>Your Cut</th><th>Date</th></tr></thead>
                <tbody>
                  {data.payments?.map((p: any) => (
                    <tr key={p.id}>
                      <td style={{ fontSize: '0.875rem' }}>{p.course?.title || (p.path ? `Path: ${p.path.title}` : '—')}</td>
                      <td><PurchaseBadge type={p.purchase_type} label={p.purchase_label} /></td>
                      <td style={{ fontSize: '0.875rem' }}>{money(Number(p.amount))}</td>
                      <td style={{ fontSize: '0.8rem' }}>{p.instructor_led_amount ? money(Number(p.instructor_led_amount)) : '—'}</td>
                      <td style={{ fontSize: '0.875rem' }} className="fw-600 text-success">{money(Number(p.creator_amount || 0))}</td>
                      <td style={{ fontSize: '0.8rem' }}>{p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          )}
          <Pagination page={page} pages={data.pages || 1} onPageChange={setPage} ariaLabel="Sales pages" />
        </>
      )}
    </div>
  );
}

export function CreatorEarnings() {
  return (
    <div className="fade-in">
      <PageTitle title="Earnings" subtitle="Your revenue from course sales" />
      <EarningsPanel />
    </div>
  );
}

export default CreatorCourses;
