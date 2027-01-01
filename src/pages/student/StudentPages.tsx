import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { enrollmentsApi, assessmentsApi } from '@/services/api';
import { Enrollment, Certificate, AssessmentSubmission } from '@/types';
import toast from 'react-hot-toast';
import { Spinner, Empty, CertCard, PageTitle, StatusBadge, Modal } from '@/components/shared/index';
import { SubmissionResult, SubmissionBadge } from '@/components/assessments/SubmissionResult';
import { apiError } from '@/utils/apiError';
import RecommendedCourses from '@/components/shared/RecommendedCourses';
import RecommendedPaths from '@/components/shared/RecommendedPaths';
import Pagination from '@/components/shared/Pagination';
import { useClientList } from '@/hooks/useClientList';
import InstructorUpgradeButton from '@/components/enrollments/InstructorUpgradeButton';

// ── MY COURSES ───────────────────────────────────
export function MyCourses() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('all');

  const reload = () => enrollmentsApi.myCourses().then(r => setEnrollments(r.data || []));
  useEffect(() => { reload().finally(() => setLoading(false)); }, []);

  const filtered = filter === 'all' ? enrollments : enrollments.filter(e => filter === 'completed' ? e.status === 'completed' || e.progress_pct >= 100 : e.status === 'active' && e.progress_pct < 100);
  const list = useClientList(filtered, (e: any) => e.course?.title || '', 12);

  return (
    <div className="fade-in">
      <PageTitle title="My Courses" subtitle="All your enrolled courses" crumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'My Courses' }]} />
      <div className="d-flex gap-2 mb-4 flex-wrap">
        {(['all', 'active', 'completed'] as const).map(f => (
          <button key={f} className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setFilter(f)} style={{ borderRadius: 999, textTransform: 'capitalize' }}>{f}</button>
        ))}
      </div>
      {enrollments.length > 6 && <input className="form-control mb-3" style={{ maxWidth: 320 }} placeholder="Search your courses…" value={list.input} onChange={e => list.setInput(e.target.value)} />}
      {loading ? <Spinner /> : filtered.length === 0 ? (
        <Empty icon="bi-book" title={filter === 'all' ? "You haven't enrolled in any courses yet" : `No ${filter} courses`}
          subtitle="Explore our course catalog to get started." action={{ label: 'Explore Courses', href: '/explore' }} />
      ) : (
        <div className="row g-3">
          {list.view.map(e => (
            <div className="col-12 col-md-6 col-lg-4" key={e.enrollment_id}>
              <div className="card h-100">
                <div style={{ height: 160, overflow: 'hidden', borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0' }}>
                  {e.course?.thumbnail
                    ? <img src={`/uploads/courses/thumbnails/${e.course.thumbnail}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, var(--primary-light), #e8f4fd)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <i className="bi bi-play-circle text-primary" style={{ fontSize: '2.5rem' }} />
                      </div>
                  }
                </div>
                <div className="p-3 flex-1">
                  <h6 className="fw-700 mb-1 truncate-2">{e.course?.title}</h6>
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <div className="progress flex-1" style={{ height: 6 }}>
                      <div className="progress-bar" style={{ width: `${e.progress_pct}%` }} />
                    </div>
                    <span className="text-primary fw-600" style={{ fontSize: '0.75rem' }}>{e.progress_pct}%</span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center">
                    <StatusBadge status={e.status} />
                    <span className="text-muted" style={{ fontSize: '0.72rem' }}>{e.completed_topics} topics done</span>
                  </div>
                  <div className="mt-2">
                    <InstructorUpgradeButton courseId={e.course?.id} mode={(e as any).learning_mode}
                      fee={Number((e.course as any)?.instructor_led_fee || 0)} onUpgraded={reload} />
                  </div>
                </div>
                <div className="p-3 border-top">
                  {e.progress_pct >= 100 || e.status === 'completed'
                    ? <Link to={`/learn/${e.course?.slug}`} className="btn btn-success btn-sm w-100 btn-icon-start"><i className="bi bi-check-circle" /> Review Course</Link>
                    : <Link to={`/learn/${e.course?.slug}`} className="btn btn-primary btn-sm w-100 btn-icon-start"><i className="bi bi-play-fill" /> Continue</Link>
                  }
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <Pagination page={list.page} pages={list.pages} onPageChange={list.setPage} ariaLabel="Course pages" />
      {!loading && enrollments.length === 0 && (<>
        <RecommendedCourses title="Picked for you" limit={4} />
        <RecommendedPaths limit={3} />
      </>)}
    </div>
  );
}

// ── MY CERTIFICATES ──────────────────────────────
export function MyCertificates() {
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { enrollmentsApi.myCertificates().then(r => setCerts(r.data || [])).finally(() => setLoading(false)); }, []);

  return (
    <div className="fade-in">
      <PageTitle title="My Certificates" subtitle={`${certs.length} certificate${certs.length !== 1 ? 's' : ''} earned`} crumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Certificates' }]} />
      {loading ? <Spinner /> : certs.length === 0 ? (
        <Empty icon="bi-award" title="No certificates yet" subtitle="Complete a course to earn your first certificate!" action={{ label: 'My Courses', href: '/my-courses' }} />
      ) : (
        <div className="row g-4">
          {certs.map(c => (
            <div className="col-sm-6 col-lg-4" key={c.id}>
              <CertCard cert={c} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── MY ASSESSMENTS ───────────────────────────────
export function MyAssessments() {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [available, setAvailable] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      assessmentsApi.mySubmissions().then(r => setSubmissions(r.data || [])),
      assessmentsApi.available().then(r => setAvailable(r.data || [])).catch(() => setAvailable([])),
    ])
      .catch(e => setError(apiError(e, 'Could not load your assessments')))
      .finally(() => setLoading(false));
  }, []);

  const open = async (id: number) => {
    setDetailLoading(true); setDetail({ id });
    try { setDetail((await assessmentsApi.getSubmission(id)).data); }
    catch (e) { toast.error(apiError(e, 'Could not load result')); setDetail(null); }
    finally { setDetailLoading(false); }
  };

  // one summary line per assessment: best score + attempts
  const best: Record<number, number> = {};
  submissions.forEach(s => { if (s.percentage != null) best[s.assessment_id] = Math.max(best[s.assessment_id] ?? 0, s.percentage); });

  return (
    <div className="fade-in">
      <PageTitle title="My Assessments" subtitle="Track your quizzes, homework and exams" crumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Assessments' }]} />
      {!loading && !error && available.length > 0 && (
        <div className="mb-4">
          <h6 className="fw-700 mb-2">Available to take</h6>
          <div className="row g-3">
            {available.map(a => {
              const m = a.my || {};
              const status = m.passed ? `Passed · best ${Math.round(m.best_percentage ?? 0)}%`
                : m.attempts_used ? `Best ${Math.round(m.best_percentage ?? 0)}% · ${m.attempts_used}/${a.max_attempts} attempts`
                : m.past_due ? 'Past due' : 'Not started';
              return (
                <div className="col-12 col-md-6 col-xl-4" key={a.id}>
                  <div className="card p-3 h-100 d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div className="fw-700" style={{ fontSize: '0.9rem' }}>{a.title}</div>
                      <span className="badge bg-primary-light text-primary" style={{ fontSize: '0.68rem', textTransform: 'capitalize' }}>{a.assessment_type}</span>
                    </div>
                    <div className="text-muted mt-1" style={{ fontSize: '0.75rem' }}>{a.course_title}{a.lesson_title ? ` · ${a.lesson_title}` : ''}</div>
                    <div className="text-muted mt-2" style={{ fontSize: '0.75rem' }}>
                      {a.questions_count} questions · {a.total_marks} marks · pass {a.pass_mark}%{a.time_limit_minutes ? ` · ${a.time_limit_minutes} min` : ''}
                      {a.due_date && <><br />Due {new Date(a.due_date).toLocaleDateString()}</>}
                    </div>
                    <div className="d-flex justify-content-between align-items-center mt-auto pt-3">
                      <span style={{ fontSize: '0.75rem' }} className={m.passed ? 'text-success fw-600' : 'text-muted'}>{status}</span>
                      <Link to={`/my-assessments/${a.id}/take`} className={`btn btn-sm ${m.can_attempt ? 'btn-primary' : 'btn-outline-secondary'}`}>
                        {m.can_attempt ? (m.attempts_used ? 'Retake' : 'Start') : 'View'}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {!loading && !error && submissions.length > 0 && <h6 className="fw-700 mb-2">My attempts</h6>}
      {loading ? <Spinner /> : error ? <div className="alert alert-danger">{error}</div> : submissions.length === 0 ? (
        available.length === 0 ? <Empty icon="bi-clipboard-check" title="No assessments yet" subtitle="Assessments added to the lessons of courses you are enrolled in will appear here." /> : null
      ) : (
        <div className="card overflow-hidden">
          <div className="table-responsive">
            <table className="table mb-0">
              <thead><tr><th>Assessment</th><th>Type</th><th>Score</th><th>Status</th><th>Submitted</th><th></th></tr></thead>
              <tbody>
                {submissions.map(s => (
                  <tr key={s.id}>
                    <td>
                      <span className="fw-600" style={{ fontSize: '0.875rem' }}>{s.assessment_title}</span><br />
                      <span className="text-muted" style={{ fontSize: '0.72rem' }}>Attempt {s.attempt_number}{best[s.assessment_id] != null && ` · best ${Math.round(best[s.assessment_id])}%`}</span>
                    </td>
                    <td><span className="badge bg-primary-light text-primary" style={{ fontSize: '0.7rem', textTransform: 'capitalize' }}>{s.assessment_type}</span></td>
                    <td>
                      {s.score != null ? (
                        <div>
                          <span className={`fw-700 ${s.passed === true ? 'text-success' : s.passed === false ? 'text-danger' : ''}`}>{Math.round(s.percentage ?? 0)}%</span>
                          <span className="text-muted" style={{ fontSize: '0.72rem' }}> ({s.score}/{s.max_score})</span>
                        </div>
                      ) : <span className="text-muted">—</span>}
                    </td>
                    <td><SubmissionBadge sub={s} /></td>
                    <td style={{ fontSize: '0.8rem' }}>{s.submitted_at ? new Date(s.submitted_at).toLocaleDateString() : '—'}</td>
                    <td className="text-nowrap">
                      <button className="btn btn-sm btn-outline-primary me-1" onClick={() => open(s.id)}>Details</button>
                      <Link to={`/my-assessments/${s.assessment_id}/take`} className="btn btn-sm btn-outline-secondary">Open</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <Modal show={!!detail} onClose={() => setDetail(null)} title={detail?.assessment_title || 'Result'}>
        {detailLoading || !detail?.status ? <Spinner /> : <SubmissionResult sub={detail} />}
      </Modal>
    </div>
  );
}

export default MyCourses;
