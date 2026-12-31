import type { ReactNode } from 'react';

/** Human label + colour for a submission, from the server's status / passed fields. */
export function submissionState(s: { status?: string; passed?: boolean | null }) {
  if (s.status === 'resubmit') return { label: 'Resubmit requested', cls: 'bg-warning text-dark' };
  if (s.status === 'pending' || s.status === 'reviewing' || s.passed === null || s.passed === undefined)
    return { label: 'Awaiting grading', cls: 'bg-warning text-dark' };
  return s.passed ? { label: 'Passed', cls: 'bg-success' } : { label: 'Not passed', cls: 'bg-danger' };
}

export function SubmissionBadge({ sub }: { sub: { status?: string; passed?: boolean | null } }) {
  const st = submissionState(sub);
  return <span className={`badge ${st.cls}`} style={{ fontSize: '0.7rem' }}>{st.label}</span>;
}

const fmt = (n: any) => (typeof n === 'number' ? (Math.round(n * 100) / 100).toString() : '—');

/** Score card + per-question breakdown. `sub.result_detail` is only present when the server allows it. */
export function SubmissionResult({ sub, footer }: { sub: any; footer?: ReactNode }) {
  const st = submissionState(sub);
  const pending = st.label === 'Awaiting grading';
  const pct = typeof sub.percentage === 'number' ? sub.percentage : 0;
  const colour = pending ? 'var(--warning, #f38207)' : sub.passed ? 'var(--success)' : 'var(--danger)';
  const detail: any[] = Array.isArray(sub.result_detail) ? sub.result_detail : [];

  return (
    <div>
      <div className="text-center mb-3">
        <div style={{ fontSize: '2.75rem', fontWeight: 900, color: colour, lineHeight: 1.1 }}>
          {pending && sub.score == null ? '—' : `${pct.toFixed(0)}%`}
        </div>
        <div className="text-muted" style={{ fontSize: '0.85rem' }}>
          Score: {fmt(sub.score)} / {fmt(sub.max_score ?? sub.total_marks)}
          {sub.pass_mark != null && <> · Pass mark: {sub.pass_mark}%</>}
        </div>
        <div className="mt-2"><span className={`badge ${st.cls}`} style={{ fontSize: '0.8rem', padding: '0.4rem 0.9rem' }}>{st.label}</span></div>
        {pending && (
          <p className="text-muted mt-2 mb-0" style={{ fontSize: '0.8rem' }}>
            Some answers need your tutor's review. The score above covers the auto-marked questions so far and will update when grading is done.
          </p>
        )}
      </div>

      <div className="progress mb-3" style={{ height: 10 }}>
        <div className="progress-bar" style={{ width: `${Math.min(100, pct)}%`, background: colour, borderRadius: 999 }} />
      </div>

      {sub.tutor_feedback && (
        <div className="p-3 rounded-3 mb-3" style={{ background: 'var(--bg)' }}>
          <div className="fw-700 mb-1" style={{ fontSize: '0.8rem' }}><i className="bi bi-person-check me-1 text-primary" />Tutor feedback</div>
          <p className="mb-0 text-muted" style={{ fontSize: '0.85rem', whiteSpace: 'pre-wrap' }}>{sub.tutor_feedback}</p>
        </div>
      )}

      {detail.length > 0 && (
        <div className="d-flex flex-column gap-2">
          <div className="fw-700" style={{ fontSize: '0.85rem' }}>Question breakdown</div>
          {detail.map((r, i) => {
            const ok = r.is_correct === true, open = r.is_correct === null || r.is_correct === undefined;
            return (
              <div key={r.question_id ?? i} className="p-3 rounded-3"
                style={{ border: `1px solid ${open ? 'var(--border)' : ok ? 'rgba(34,197,94,.45)' : 'rgba(239,68,68,.45)'}`, background: open ? 'transparent' : ok ? 'rgba(34,197,94,.10)' : 'rgba(239,68,68,.10)' }}>
                <div className="d-flex justify-content-between gap-2">
                  <div className="fw-600" style={{ fontSize: '0.85rem' }}>{i + 1}. {r.body}</div>
                  <span className="text-nowrap fw-700" style={{ fontSize: '0.8rem' }}>{fmt(r.points_earned)} / {fmt(r.max_points)}</span>
                </div>
                <div className="mt-1" style={{ fontSize: '0.8rem' }}>
                  <span className="text-muted">Your answer: </span>{r.response ? String(r.response) : <em className="text-muted">No answer</em>}
                </div>
                {r.correct_answer && !open && !ok && (
                  <div style={{ fontSize: '0.8rem' }}><span className="text-muted">Correct answer: </span>{String(r.correct_answer).startsWith('[') ? safeList(r.correct_answer) : r.correct_answer}</div>
                )}
                {open && <div className="text-muted" style={{ fontSize: '0.75rem' }}>Awaiting grading</div>}
                {r.explanation && <div className="text-muted mt-1" style={{ fontSize: '0.78rem' }}><i className="bi bi-lightbulb me-1" />{r.explanation}</div>}
                {(r.ai_feedback || r.tutor_feedback) && (
                  <div className="text-muted mt-1" style={{ fontSize: '0.78rem' }}>
                    <i className="bi bi-chat-left-text me-1" />{r.tutor_feedback || r.ai_feedback}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {footer}
    </div>
  );
}

function safeList(v: string) {
  try { const a = JSON.parse(v); return Array.isArray(a) ? a.join(', ') : v; } catch { return v; }
}
