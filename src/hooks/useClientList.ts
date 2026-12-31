import { useEffect, useMemo, useState } from 'react';

/** Search + pagination over a list that is already in memory (lists the API returns whole). Debounced, case-insensitive. */
export function useClientList<T>(items: T[], text: (item: T) => string, perPage = 20) {
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setQ(input.trim().toLowerCase()); setPage(1); }, 200); return () => clearTimeout(t); }, [input]);
  const filtered = useMemo(() => (q ? items.filter(i => text(i).toLowerCase().includes(q)) : items), [items, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safe = Math.min(page, pages);
  const view = useMemo(() => filtered.slice((safe - 1) * perPage, safe * perPage), [filtered, safe, perPage]);
  return { input, setInput, page: safe, setPage, pages, view, total: filtered.length, searching: !!q };
}
