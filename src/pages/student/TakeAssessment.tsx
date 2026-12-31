import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { assessmentsApi } from '@/services/api';
import { Spinner } from '@/components/shared/index';
import { SubmissionResult } from '@/components/assessments/SubmissionResult';
import { apiError } from '@/utils/apiError';

type Phase = 'intro' | 'taking' | 'done';

const safeStore = {
  get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* ignore */ } },
  del: (k: string) => { try { sessionStorage.removeItem(k); } catch { /* ignore */ } },
};

const optText = (o: any) => (typeof o === 'string' ? o : o?.text ?? '');

export default function TakeAssessment() {
  const { assessmentId } = useParams<{ assessmentId: string }>();
  const id = Number(assessmentId);

  const [assessment, setAssessment] = useState<any | null>(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [phase, setPhase]           = useState<Phase>('intro');
  const [answers, setAnswers]       = useState<Record<number, string>>({});
  const [currentQ, setCurrentQ]     = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult]         = useState<any>(null);
  const [lastSub, setLastSub]       = useState<any>(null);
  const [deadline, setDeadline]     = useState<number | null>(null);   // epoch ms
  const [timeLeft, setTimeLeft]     = useState<number | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const submittingRef = useRef(false);

  const draftKey = `assessment-draft-${id}`;
  const timerKey = `assessment-start-${id}`;

  const load = useCallback(() => {
    setLoading(true); setError('');
    assessmentsApi.get(id)
      .then(async r => {
        const a = r.data;
        setAssessment(a);
        if (a.my?.last_submission) {
          try { const s = await assessmentsApi.getSubmission(a.my.last_submission.id); setLastSub(s.data); } catch { /* optional */ }
        }
        // resume an attempt that was started in this browser tab (refresh-safe)
        const started = Number(safeStore.get(timerKey));
        if (a.my?.can_attempt && started) {
          const draft = safeStore.get(draftKey);
          if (draft) { try { setAnswers(JSON.parse(draft)); } catch { /* ignore */ } }
          if (a.time_limit_minutes) setDeadline(started + a.time_limit_minutes * 60000);
          setPhase('taking');
        }
      })
      .catch(e => setError(apiError(e, 'Assessment not found')))
      .finally(() => setLoading(false));
  }, [id, draftKey, timerKey]);

  useEffect(() => { if (id) load(); }, [id, load]);

  const submit = useCallback(async (force = false) => {
    if (!assessment || submittingRef.current) return;
    const qs: any[] = assessment.questions || [];
    const unanswered = qs.filter(q => !(answersRef.current[q.id] || '').trim());
    if (!force && unanswered.length > 0 &&
        !window.confirm(`You have ${unanswered.length} unanswered question(s). Submit anyway?`)) return;
    submittingRef.current = true; setSubmitting(true);
    try {
      const res = await assessmentsApi.submit({
        assessment_id: assessment.id,
        answers: qs.map(q => ({ question_id: q.id, response: answersRef.current[q.id] || '' })),
      });
      safeStore.del(draftKey); safeStore.del(timerKey);
      setResult(res.data); setPhase('done'); setDeadline(null);
      toast.success('Assessment submitted!');
    } catch (e: any) {
      toast.error(apiError(e, 'Submission failed'));
      if (e?.response?.status === 400 || e?.response?.status === 403) load();   // deadline / attempts changed
    } finally { submittingRef.current = false; setSubmitting(false); }
  }, [assessment, draftKey, timerKey, load]);

  // countdown based on a fixed deadline, so it survives re-renders / refreshes
  useEffect(() => {
    if (!deadline || phase !== 'taking') { setTimeLeft(null); return; }
    const tick = () => {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setTimeLeft(left);
      if (left <= 0) submit(true);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [deadline, phase, submit]);

  const start = () => {
    const now = Date.now();
    safeStore.set(timerKey, String(now));
    setAnswers({});
    if (assessment?.time_limit_minutes) setDeadline(now + assessment.time_limit_minutes * 60000);
    setCurrentQ(0); setPhase('taking');
  };

  const setAnswer = (qid: number, value: string) => {
    setAnswers(prev => {
      const next = { ...prev, [qid]: value };
      safeStore.set(draftKey, JSON.stringify(next));
      return next;
    });
  };

  const toggleMulti = (qid: number, text: string) => {
    const cur = (answers[qid] || '').split(',').map(s => s.trim()).filter(Boolean);
    const next = cur.includes(text) ? cur.filter(t => t !== text) : [...cur, text];
    setAnswer(qid, next.join(','));
  };

  const fmtTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  if (loading) return <Spinner />;
  if (error || !assessment) return (
    <div className="text-center py-5">
      <i className="bi bi-exclamation-circle text-muted" style={{ fontSize: '3rem' }} />
      <h5 className="mt-3">{error || 'Assessment not found'}</h5>
      <Link to="/my-assessments" className="btn btn-primary mt-3">Back to Assessments</Link>
    </div>
  );

  const my = assessment.my;                       // undefined for staff previews
  const questions: any[] = assessment.questions || [];
  const dueText = assessment.due_date ? new Date(assessment.due_date).toLocaleString() : null;

  /* ── Result ── */
  if (phase === 'done' && result) {
    const canRetry = my && my.attempts_remaining - 1 > 0 && !my.past_due && !(result.passed);
    return (
      <div className="fade-in" style={{ maxWidth: 680, margin: '0 auto' }}>
        <div className="card p-4">
          <h5 className="fw-bold text-center mb-3">{assessment.title}</h5>
          <SubmissionResult sub={{ ...result, pass_mark: assessment.pass_mark }} />
          <div className="d-flex gap-2 justify-content-center flex-wrap mt-4">
            <Link to="/my-assessments" className="btn btn-outline-secondary btn-icon-start"><i className="bi bi-arrow-left" /> All Assessments</Link>
            {canRetry && <button className="btn btn-primary btn-icon-start" onClick={() => { setResult(null); load(); }}><i className="bi bi-arrow-repeat" /> Try again</button>}
            <Link to="/my-courses" className="btn btn-outline-primary btn-icon-start"><i className="bi bi-book" /> My Courses</Link>
          </div>
        </div>
      </div>
    );
  }

  /* ── Intro / blocked ── */
  if (phase === 'intro') {
    const blocked = my && !my.can_attempt;
    return (
      <div className="fade-in" style={{ maxWidth: 680, margin: '0 auto' }}>
        <div className="card p-4">
          <div className="d-flex align-items-start justify-content-between flex-wrap gap-2 mb-2">
            <div>
              <h4 className="fw-bold mb-1">{assessment.title}</h4>
              <span className="badge bg-primary-light text-primary" style={{ textTransform: 'capitalize' }}>{assessment.assessment_type}</span>
            </div>
          </div>
          {assessment.instructions && <p className="text-muted mt-2" style={{ whiteSpace: 'pre-wrap', fontSize: '0.9rem' }}>{assessment.instructions}</p>}
          <div className="row g-2 my-2" style={{ fontSize: '0.85rem' }}>
            <div className="col-6 col-md-3"><div className="p-2 rounded-3 text-center" style={{ background: 'var(--bg)' }}><div className="fw-700">{questions.length}</div><div className="text-muted" style={{ fontSize: '0.72rem' }}>Questions</div></div></div>
            <div className="col-6 col-md-3"><div className="p-2 rounded-3 text-center" style={{ background: 'var(--bg)' }}><div className="fw-700">{assessment.total_marks}</div><div className="text-muted" style={{ fontSize: '0.72rem' }}>Total marks</div></div></div>
            <div className="col-6 col-md-3"><div className="p-2 rounded-3 text-center" style={{ background: 'var(--bg)' }}><div className="fw-700">{assessment.pass_mark}%</div><div className="text-muted" style={{ fontSize: '0.72rem' }}>To pass</div></div></div>
            <div className="col-6 col-md-3"><div className="p-2 rounded-3 text-center" style={{ background: 'var(--bg)' }}><div className="fw-700">{assessment.time_limit_minutes ? `${assessment.time_limit_minutes} min` : 'None'}</div><div className="text-muted" style={{ fontSize: '0.72rem' }}>Time limit</div></div></div>
          </div>
          {my && (
            <div className="text-muted mb-3" style={{ fontSize: '0.82rem' }}>
              Attempts: {my.attempts_used} of {assessment.max_attempts} used
              {my.best_percentage != null && <> · Best score: <strong>{Math.round(my.best_percentage)}%</strong></>}
              {dueText && <> · Due {dueText}</>}
            </div>
          )}

          {blocked ? (
            <div className="alert alert-warning mb-3" style={{ fontSize: '0.85rem' }}>
              {my.past_due ? 'The deadline for this assessment has passed.' : 'You have used all your attempts.'}
            </div>
          ) : questions.length === 0 ? (
            <div className="alert alert-info mb-3" style={{ fontSize: '0.85rem' }}>This assessment has no questions yet.</div>
          ) : (
            <button className="btn btn-primary fw-700 px-4" onClick={start}>
              <i className="bi bi-play-fill me-1" />{my?.attempts_used ? 'Start another attempt' : 'Start assessment'}
            </button>
          )}
          {!my && <div className="text-muted mt-2" style={{ fontSize: '0.78rem' }}>Preview mode — staff submissions are not tracked as a student's progress.</div>}

          {lastSub && (
            <div className="mt-4 pt-3" style={{ borderTop: '1px solid var(--border)' }}>
              <div className="fw-700 mb-2" style={{ fontSize: '0.9rem' }}>Your latest attempt (#{lastSub.attempt_number})</div>
              <SubmissionResult sub={{ ...lastSub, pass_mark: assessment.pass_mark }} />
            </div>
          )}
          <div className="mt-3"><Link to="/my-assessments" className="small">← All assessments</Link></div>
        </div>
      </div>
    );
  }

  /* ── Taking ── */
  const q = questions[currentQ];
  const answeredCount = questions.filter(x => (answers[x.id] || '').trim()).length;
  const progress = questions.length ? (answeredCount / questions.length) * 100 : 0;
  const selected = (answers[q?.id] || '');
  const multi = selected.split(',').map(s => s.trim()).filter(Boolean);

  const choice = (text: string, active: boolean, onClick: () => void, type: 'radio' | 'checkbox') => (
    <label key={text} className={`d-flex align-items-center gap-3 p-3 rounded-3 ${active ? 'bg-primary-light' : 'bg-light'}`}
      style={{ cursor: 'pointer', border: `2px solid ${active ? 'var(--primary)' : 'transparent'}`, transition: 'var(--transition)' }}>
      <input type={type} checked={active} onChange={onClick} className="form-check-input mt-0" style={{ flexShrink: 0 }} />
      <span style={{ fontSize: '0.9rem' }}>{text}</span>
    </label>
  );

  return (
    <div className="fade-in" style={{ maxWidth: 760, margin: '0 auto' }}>
      <div className="card mb-3 p-3">
        <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
          <div>
            <h5 className="fw-bold mb-0">{assessment.title}</h5>
            <div className="text-muted" style={{ fontSize: '0.8rem' }}>
              <span className="badge bg-primary-light text-primary me-2" style={{ textTransform: 'capitalize' }}>{assessment.assessment_type}</span>
              {assessment.total_marks} marks · Pass: {assessment.pass_mark}%
            </div>
          </div>
          {timeLeft !== null && (
            <div className={`d-flex align-items-center gap-2 px-3 py-2 rounded-3 fw-700 ${timeLeft < 60 ? 'bg-danger text-white' : timeLeft < 300 ? 'bg-warning' : 'bg-light'}`}
              style={{ fontSize: '1.15rem', minWidth: 90, justifyContent: 'center' }}>
              <i className="bi bi-clock" />{fmtTime(timeLeft)}
            </div>
          )}
        </div>
        <div className="mt-3">
          <div className="d-flex justify-content-between mb-1 text-muted" style={{ fontSize: '0.75rem' }}>
            <span>{answeredCount} of {questions.length} answered</span><span>{Math.round(progress)}%</span>
          </div>
          <div className="progress" style={{ height: 6 }}><div className="progress-bar bg-success" style={{ width: `${progress}%` }} /></div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="card p-4">
            <div className="d-flex align-items-center gap-2 mb-3">
              <span className="badge bg-primary" style={{ minWidth: 32 }}>{currentQ + 1}</span>
              <span className="text-muted" style={{ fontSize: '0.8rem' }}>of {questions.length} · {q?.marks} mark{q?.marks !== 1 ? 's' : ''}</span>
            </div>
            <h6 className="fw-700 mb-4" style={{ fontSize: '1rem', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{q?.body}</h6>

            {q?.question_type === 'mcq' && (
              <div className="d-flex flex-column gap-2">
                {(q.options || []).map((o: any) => choice(optText(o), selected === optText(o), () => setAnswer(q.id, optText(o)), 'radio'))}
              </div>
            )}
            {q?.question_type === 'multi_select' && (
              <>
                <div className="text-muted mb-2" style={{ fontSize: '0.78rem' }}>Select all that apply.</div>
                <div className="d-flex flex-column gap-2">
                  {(q.options || []).map((o: any) => choice(optText(o), multi.includes(optText(o)), () => toggleMulti(q.id, optText(o)), 'checkbox'))}
                </div>
              </>
            )}
            {q?.question_type === 'true_false' && (
              <div className="d-flex gap-3">
                {['True', 'False'].map(opt => (
                  <button key={opt} type="button"
                    className={`flex-fill p-3 rounded-3 fw-600 ${selected.toLowerCase() === opt.toLowerCase() ? 'bg-primary text-white' : 'bg-light'}`}
                    style={{ border: `2px solid ${selected.toLowerCase() === opt.toLowerCase() ? 'var(--primary)' : 'var(--border)'}` }}
                    onClick={() => setAnswer(q.id, opt)}>{opt}</button>
                ))}
              </div>
            )}
            {q?.question_type === 'fill_blank' && (
              <input className="form-control" placeholder="Type your answer…" value={selected} onChange={e => setAnswer(q.id, e.target.value)} />
            )}
            {(q?.question_type === 'short_answer' || q?.question_type === 'essay' || q?.question_type === 'file_upload') && (
              <textarea className="form-control" rows={q.question_type === 'essay' ? 8 : 4}
                placeholder={q.question_type === 'essay' ? 'Write your response here…' : 'Type your answer here…'}
                value={selected} onChange={e => setAnswer(q.id, e.target.value)} />
            )}

            <div className="d-flex justify-content-between mt-4">
              <button className="btn btn-outline-secondary btn-icon-start" onClick={() => setCurrentQ(p => Math.max(0, p - 1))} disabled={currentQ === 0}>
                <i className="bi bi-chevron-left" /> Previous
              </button>
              {currentQ < questions.length - 1 ? (
                <button className="btn btn-primary btn-icon-start" onClick={() => setCurrentQ(p => p + 1)}>Next <i className="bi bi-chevron-right" /></button>
              ) : (
                <button className="btn btn-success btn-icon-start fw-700" onClick={() => submit()} disabled={submitting}>
                  {submitting ? <><span className="spinner-border spinner-border-sm me-2" />Submitting…</> : <><i className="bi bi-check-circle" /> Submit</>}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="card p-3">
            <h6 className="fw-700 mb-3">Questions</h6>
            <div className="d-flex flex-wrap gap-2">
              {questions.map((x, i) => (
                <button key={x.id}
                  className={`btn btn-sm ${i === currentQ ? 'btn-primary' : (answers[x.id] || '').trim() ? 'btn-success' : 'btn-outline-secondary'}`}
                  style={{ width: 36, height: 36, padding: 0, borderRadius: 6 }} onClick={() => setCurrentQ(i)}>{i + 1}</button>
              ))}
            </div>
            <button className="btn btn-success w-100 mt-3 fw-600 btn-icon-start" onClick={() => submit()} disabled={submitting}>
              {submitting ? <span className="spinner-border spinner-border-sm me-1" /> : <i className="bi bi-check-circle" />}
              Submit ({answeredCount}/{questions.length})
            </button>
            <div className="text-muted mt-2" style={{ fontSize: '0.72rem' }}>Your answers are saved on this device while you work.</div>
          </div>
          {assessment.instructions && (
            <div className="card p-3 mt-3">
              <h6 className="fw-700 mb-2" style={{ fontSize: '0.85rem' }}>Instructions</h6>
              <p className="text-muted mb-0" style={{ fontSize: '0.8rem', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{assessment.instructions}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
