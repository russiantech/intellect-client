import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { communityApi } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { resolveImage } from '@/utils/resolveImage';

const Stars = ({ n }: { n: number }) => (
  <span style={{ color: '#f5a623' }} aria-label={`${n} out of 5`}>{[1, 2, 3, 4, 5].map(i => <i key={i} className={`bi ${i <= n ? 'bi-star-fill' : 'bi-star'}`} />)}</span>
);

/** Popularity, likes and learner reviews. Everything shown is a real count. */
export default function CourseCommunity({ courseId }: { courseId: number }) {
  const { user } = useAuth();
  const isAdmin = !!user && (user.roles || []).some(r => r === 'admin' || r === 'super_admin');
  const [stats, setStats] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const loadStats = () => communityApi.engagement(courseId).then(r => setStats(r.data)).catch(() => {});
  const loadComments = (pg = 1) => communityApi.comments(courseId, pg).then(r => {
    setItems(prev => pg === 1 ? r.data.items : [...prev, ...r.data.items]); setTotal(r.data.total); setPage(pg);
  }).catch(() => {});
  useEffect(() => { loadStats(); loadComments(1); }, [courseId, user?.id]);

  const like = async () => {
    if (!user) return toast('Sign in and enrol to like this course');
    try { const r = await communityApi.like(courseId); setStats((s: any) => ({ ...s, liked_by_me: r.data.liked, like_count: r.data.like_count })); }
    catch (e: any) { toast.error(e.response?.status === 403 ? 'Only enrolled learners can like a course' : 'Could not update like'); }
  };
  const submit = async () => {
    setBusy(true);
    try { await communityApi.postComment(courseId, { rating, comment: text.trim() || undefined }); toast.success('Thanks for your review'); setText(''); loadStats(); loadComments(1); }
    catch (e: any) { const d = e.response?.data?.detail; toast.error(typeof d === 'string' ? d : 'Could not post review'); }
    finally { setBusy(false); }
  };
  const remove = async (id: number) => {
    try { await communityApi.deleteComment(id); setItems(p => p.filter(x => x.id !== id)); setTotal(t => t - 1); loadStats(); }
    catch { toast.error('Could not delete'); }
  };

  if (!stats) return null;
  return (
    <div className="cd-section-card cd-card-pad">
      <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
        <h5 className="mb-0 fw-700">Learner reviews</h5>
        <span className="small text-muted"><i className="bi bi-people me-1" />{stats.enrolled_count} enrolled</span>
        {stats.avg_rating != null && <span className="small"><Stars n={Math.round(stats.avg_rating)} /> <b>{stats.avg_rating}</b> <span className="text-muted">({stats.feedback_count})</span></span>}
        <button className={`btn btn-sm ms-auto ${stats.liked_by_me ? 'btn-danger' : 'btn-outline-danger'}`} onClick={like} aria-pressed={stats.liked_by_me}>
          <i className={`bi ${stats.liked_by_me ? 'bi-heart-fill' : 'bi-heart'} me-1`} />{stats.like_count}
        </button>
      </div>

      {stats.can_engage && (
        <div className="border rounded-3 p-3 mb-3">
          <div className="d-flex align-items-center gap-2 mb-2">
            {[1, 2, 3, 4, 5].map(i => (
              <button key={i} type="button" className="btn btn-link p-0" style={{ color: '#f5a623', fontSize: '1.3rem' }} onClick={() => setRating(i)} aria-label={`${i} star${i > 1 ? 's' : ''}`}>
                <i className={`bi ${i <= rating ? 'bi-star-fill' : 'bi-star'}`} /></button>
            ))}
          </div>
          <textarea className="form-control mb-2" rows={3} maxLength={1000} placeholder="Share what you thought of this course (optional)" value={text} onChange={e => setText(e.target.value)} />
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={submit}>{busy ? 'Posting…' : 'Post review'}</button>
        </div>
      )}

      {items.length === 0 ? <div className="text-muted small">No written reviews yet.</div> : items.map(c => (
        <div key={c.id} className="d-flex gap-2 py-2 border-top">
          <img src={resolveImage(c.author.image) || undefined} alt="" width={36} height={36} className="rounded-circle flex-shrink-0" style={{ objectFit: 'cover', background: 'var(--border)' }} />
          <div className="flex-grow-1" style={{ minWidth: 0 }}>
            <div className="d-flex flex-wrap gap-2 align-items-center"><span className="fw-600 small">{c.author.name}</span><Stars n={c.rating} />
              <span className="text-muted" style={{ fontSize: '0.72rem' }}>{c.created_at ? new Date(c.created_at).toLocaleDateString('en-NG') : ''}</span></div>
            <div style={{ fontSize: '0.88rem', overflowWrap: 'anywhere' }}>{c.comment}</div>
          </div>
          {(c.mine || isAdmin) && <button className="btn btn-sm btn-link text-danger p-0 align-self-start" onClick={() => remove(c.id)} aria-label="Delete review"><i className="bi bi-trash" /></button>}
        </div>
      ))}
      {items.length < total && <button className="btn btn-sm btn-outline-secondary mt-2" onClick={() => loadComments(page + 1)}>Show more</button>}
    </div>
  );
}
