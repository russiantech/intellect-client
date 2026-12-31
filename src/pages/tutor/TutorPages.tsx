import SessionActions from '@/components/shared/SessionActions';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { adminApi, assessmentsApi, coursesApi } from '@/services/api';
import { Schedule, AssessmentSubmission } from '@/types';
import { Spinner, Empty, PageTitle, Avatar, StatusBadge, Modal } from '@/components/shared/index';
import { useAuth } from '@/context/AuthContext';
import { SubmissionBadge } from '@/components/assessments/SubmissionResult';
import { apiError } from '@/utils/apiError';

// ── TUTOR DASHBOARD ───────────────────────────────
export function TutorDashboard() {
  const { user } = useAuth();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { adminApi.listSchedules().then(r => setSchedules(r.data || [])).finally(() => setLoading(false)); }, []);

  const upcoming = schedules.filter(s => new Date(s.start_time) >= new Date()).slice(0, 5);

  return (
    <div className="fade-in">
      <PageTitle title={`Tutor Dashboard`} subtitle={`Welcome, ${user?.name || user?.username}`} />
      <div className="row g-4">
        <div className="col-lg-8">
          <h2 className="small-title">Upcoming Sessions</h2>
          {loading ? <Spinner /> : upcoming.length === 0 ? (
            <Empty icon="bi-calendar-x" title="No upcoming sessions" subtitle="Schedules assigned to you will appear here." />
          ) : (
            <div className="d-flex flex-column gap-3">
              {upcoming.map(s => (
                <div key={s.id} className="card p-3 d-flex flex-row align-items-center gap-3">
                  <div className="stat-icon blue" style={{ width: 48, height: 48, flexShrink: 0 }}>
                    <i className="bi bi-camera-video" />
                  </div>
                  <div className="flex-1">
                    <div className="fw-700" style={{ fontSize: '0.9rem' }}>{s.title}</div>
                    <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                      {new Date(s.start_time).toLocaleDateString('en-NG', { weekday: 'long', month: 'short', day: 'numeric' })} at{' '}
                      {new Date(s.start_time).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <SessionActions s={s} />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="col-lg-4">
          <h2 className="small-title">Quick Links</h2>
          <div className="d-flex flex-column gap-2">
            {[
              { to: '/tutor/courses', icon: 'bi-journal-text', label: 'My Assigned Courses' },
              { to: '/tutor/students', icon: 'bi-people', label: 'My Students' },
              { to: '/tutor/assessments', icon: 'bi-clipboard-check', label: 'Grade Assessments' },
              { to: '/tutor/schedules', icon: 'bi-calendar3', label: 'My Schedules' },
            ].map(l => (
              <Link key={l.to} to={l.to} className="card p-3 d-flex flex-row align-items-center gap-3 text-decoration-none">
                <i className={`bi ${l.icon} text-primary`} style={{ fontSize: '1.2rem', width: 24 }} />
                <span className="fw-600" style={{ fontSize: '0.875rem' }}>{l.label}</span>
                <i className="bi bi-chevron-right text-muted ms-auto" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── TUTOR SCHEDULES ───────────────────────────────
export function TutorSchedules() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { adminApi.listSchedules().then(r => setSchedules(r.data || [])).finally(() => setLoading(false)); }, []);

  return (
    <div className="fade-in">
      <PageTitle title="My Schedules" subtitle="Live sessions and class timetable" />
      {loading ? <Spinner /> : schedules.length === 0 ? <Empty icon="bi-calendar3" title="No schedules assigned" /> : (
        <div className="row g-3">
          {schedules.map(s => (
            <div key={s.id} className="col-md-6 col-lg-4">
              <div className="card p-4 h-100">
                <div className="d-flex align-items-start justify-content-between mb-2">
                  <div className="stat-icon blue" style={{ width: 40, height: 40 }}><i className="bi bi-calendar3" /></div>
                  {new Date(s.start_time) >= new Date() ? <span className="badge bg-success" style={{ fontSize: '0.65rem' }}>Upcoming</span> : <span className="badge bg-secondary" style={{ fontSize: '0.65rem' }}>Past</span>}
                </div>
                <h6 className="fw-700 mb-1">{s.title}</h6>
                {s.description && <p className="text-muted mb-2" style={{ fontSize: '0.8rem' }}>{s.description}</p>}
                <div className="text-muted mb-1" style={{ fontSize: '0.78rem' }}>
                  <i className="bi bi-clock me-1" />{new Date(s.start_time).toLocaleString('en-NG', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </div>
                <div className="text-muted mb-3" style={{ fontSize: '0.78rem' }}>
                  <i className="bi bi-hourglass me-1" />{Math.round((new Date(s.end_time).getTime() - new Date(s.start_time).getTime()) / 60000)}min
                </div>
                <div className="d-flex gap-2 flex-wrap mt-auto">
                  <SessionActions s={s} />
                  <a href={`/tutor/schedules/${s.id}/attendance`} className="btn btn-sm btn-outline-secondary btn-icon-start"><i className="bi bi-person-check" /> Attendance</a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── TUTOR ASSESSMENTS (grade submissions) ─────────
export function TutorAssessments() {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'reviewing'>('reviewing');
  const [grading, setGrading] = useState<any | null>(null);       // full submission with result_detail
  const [scores, setScores] = useState<Record<number, { score: number; feedback: string }>>({});
  const [overall, setOverall] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    assessmentsApi.staffSubmissions(filter === 'reviewing' ? { status: 'reviewing' } : {})
      .then(r => { setSubmissions(r.data || []); setError(''); })
      .catch(e => setError(apiError(e, 'Could not load submissions')))
      .finally(() => setLoading(false));
  };
  useEffect(load, [filter]);                                     // eslint-disable-line react-hooks/exhaustive-deps

  const openGrade = async (s: any) => {
    try {
      const full = (await assessmentsApi.getSubmission(s.id)).data;
      const init: Record<number, { score: number; feedback: string }> = {};
      (full.result_detail || []).forEach((r: any) => {
        init[r.question_id] = { score: r.points_earned ?? 0, feedback: r.tutor_feedback || r.ai_feedback || '' };
      });
      setScores(init); setOverall(full.tutor_feedback || ''); setGrading(full);
    } catch (e) { toast.error(apiError(e, 'Could not open submission')); }
  };

  const save = async () => {
    if (!grading) return;
    setSaving(true);
    try {
      await assessmentsApi.grade({
        submission_id: grading.id,
        overall_feedback: overall,
        answers: (grading.result_detail || []).map((r: any) => ({
          question_id: r.question_id,
          score: Math.max(0, Math.min(Number(scores[r.question_id]?.score) || 0, r.max_points)),
          feedback: scores[r.question_id]?.feedback || '',
        })),
      });
      toast.success('Submission graded!');
      setGrading(null); load();
    } catch (e) { toast.error(apiError(e, 'Grading failed')); }
    finally { setSaving(false); }
  };

  return (
    <div className="fade-in">
      <PageTitle title="Assessments" subtitle="Review and grade student submissions" />
      <div className="d-flex gap-2 mb-3">
        <button className={`btn btn-sm ${filter === 'reviewing' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setFilter('reviewing')}>Needs grading</button>
        <button className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setFilter('all')}>All submissions</button>
      </div>
      {loading ? <Spinner /> : error ? <div className="alert alert-danger">{error}</div> : submissions.length === 0 ? <Empty icon="bi-clipboard-check" title={filter === 'reviewing' ? 'Nothing waiting for grading' : 'No submissions yet'} /> : (
        <div className="card overflow-hidden">
          <div className="table-responsive">
            <table className="table mb-0">
              <thead><tr><th>Assessment</th><th>Student</th><th>Attempt</th><th>Score</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {submissions.map(s => (
                  <tr key={s.id}>
                    <td><span className="fw-600" style={{ fontSize: '0.875rem' }}>{s.assessment_title}</span></td>
                    <td style={{ fontSize: '0.8rem' }}>{s.student_name}<br /><span className="text-muted" style={{ fontSize: '0.7rem' }}>{s.student_email}</span></td>
                    <td style={{ fontSize: '0.8rem' }}>{s.attempt_number}</td>
                    <td>{s.score != null ? <span className={`fw-700 ${s.passed === true ? 'text-success' : s.passed === false ? 'text-danger' : ''}`}>{Math.round(s.percentage ?? 0)}%</span> : <span className="text-muted">—</span>}</td>
                    <td><SubmissionBadge sub={s} /></td>
                    <td><button className="btn btn-sm btn-outline-primary" onClick={() => openGrade(s)}>{s.status === 'returned' ? 'Edit grade' : 'Grade'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <Modal show={!!grading} onClose={() => setGrading(null)} title={`Grade: ${grading?.assessment_title || ''}`}
        footer={<div className="d-flex gap-2 ms-auto"><button className="btn btn-outline-secondary" onClick={() => setGrading(null)}>Cancel</button><button className="btn btn-primary" onClick={save} disabled={saving}>{saving && <span className="spinner-border spinner-border-sm me-1" />}Save grade</button></div>}>
        {(grading?.result_detail || []).map((r: any, i: number) => (
          <div key={r.question_id} className="mb-3 p-3 rounded-3" style={{ border: '1px solid var(--border)' }}>
            <div className="fw-600" style={{ fontSize: '0.85rem' }}>{i + 1}. {r.body}</div>
            <div className="my-1" style={{ fontSize: '0.8rem' }}><span className="text-muted">Answer: </span>{r.response || <em className="text-muted">No answer</em>}</div>
            {r.correct_answer && <div className="text-muted" style={{ fontSize: '0.75rem' }}>Expected: {r.correct_answer}</div>}
            <div className="row g-2 mt-1">
              <div className="col-4 col-md-3">
                <input type="number" className="form-control form-control-sm" min={0} max={r.max_points} step={0.5}
                  value={scores[r.question_id]?.score ?? 0}
                  onChange={e => setScores(p => ({ ...p, [r.question_id]: { ...(p[r.question_id] || { feedback: '' }), score: Number(e.target.value) } }))} />
                <div className="text-muted" style={{ fontSize: '0.68rem' }}>out of {r.max_points}</div>
              </div>
              <div className="col-8 col-md-9">
                <input className="form-control form-control-sm" placeholder="Feedback (optional)" value={scores[r.question_id]?.feedback || ''}
                  onChange={e => setScores(p => ({ ...p, [r.question_id]: { ...(p[r.question_id] || { score: 0 }), feedback: e.target.value } }))} />
              </div>
            </div>
          </div>
        ))}
        <label className="form-label fw-600" style={{ fontSize: '0.8rem' }}>Overall feedback for the student</label>
        <textarea className="form-control" rows={3} value={overall} onChange={e => setOverall(e.target.value)} placeholder="Provide constructive feedback…" />
      </Modal>
    </div>
  );
}

// ── TUTOR STUDENTS ────────────────────────────────
export function TutorStudents() {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    if (user) adminApi.listTutorAssignments({ tutor_id: user.id }).then(r => setAssignments(r.data || [])).finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="fade-in">
      <PageTitle title="My Students" subtitle="Students assigned to your courses" />
      {loading ? <Spinner /> : assignments.length === 0 ? <Empty icon="bi-people" title="No student assignments yet" /> : (
        <div className="row g-3">
          {assignments.map(a => (
            <div key={a.id} className="col-md-6 col-lg-4">
              <div className="card p-3">
                <div className="fw-700 mb-1" style={{ fontSize: '0.875rem' }}>{a.course?.title}</div>
                <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                  {a.student_id ? `Student ID: ${a.student_id}` : 'All students in course'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TutorCourses() {
  const { user } = useAuth();
  return (
    <div className="fade-in">
      <PageTitle title="My Assigned Courses" />
      <div className="text-center py-5 text-muted">
        <i className="bi bi-journal-text d-block mb-3" style={{ fontSize: '3rem' }} />
        <p>Courses assigned to you as a tutor will appear here. Contact your admin to get course assignments.</p>
        <Link to="/explore" className="btn btn-primary btn-icon-start"><i className="bi bi-compass" /> Explore Courses</Link>
      </div>
    </div>
  );
}

export default TutorDashboard;
