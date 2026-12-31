/** Newer/Older pager for lists whose API returns a plain array (no total): "Older" is offered while a full page came back. */
export default function SimplePager({ page, count, perPage, onChange }: { page: number; count: number; perPage: number; onChange: (p: number) => void }) {
  if (page === 1 && count < perPage) return null;
  return (
    <div className="d-flex justify-content-center align-items-center gap-3 mt-3">
      <button className="btn btn-sm btn-outline-secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}><i className="bi bi-chevron-left" /> Newer</button>
      <span className="text-muted small">Page {page}</span>
      <button className="btn btn-sm btn-outline-secondary" disabled={count < perPage} onClick={() => onChange(page + 1)}>Older <i className="bi bi-chevron-right" /></button>
    </div>
  );
}
