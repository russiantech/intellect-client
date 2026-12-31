import { useEffect, useMemo, useRef, useState } from 'react';

export interface SearchOption { value: string | number; label: string; hint?: string }
interface Props {
  options: SearchOption[];
  value: string | number | '';
  onChange: (value: string | number | '') => void;
  placeholder?: string;
  emptyLabel?: string;           // when set, adds a "none" entry that clears the selection
  /** Server-side search: called (debounced) with the typed text; parent replaces `options`. Local filtering still applies. */
  onQuery?: (q: string) => void;
  disabled?: boolean;
  id?: string;
}

/** Searchable single select (type to filter, ↑/↓ + Enter, Esc). Same look as BankSelect; theme-variable styled. */
export default function SearchSelect({ options, value, onChange, placeholder = 'Search…', emptyLabel, onQuery, disabled, id }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const selected = options.find(o => String(o.value) === String(value));
  const [selectedLabel, setSelectedLabel] = useState('');
  useEffect(() => { if (selected) setSelectedLabel(selected.label); else if (value === '') setSelectedLabel(''); }, [selected, value]);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const base = t ? options.filter(o => o.label.toLowerCase().includes(t)) : options;
    return emptyLabel && !t ? [{ value: '' as const, label: emptyLabel }, ...base] : base;
  }, [options, q, emptyLabel]);

  useEffect(() => { setActive(0); }, [q, open]);
  useEffect(() => {
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) { setOpen(false); setQ(''); } };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, []);
  useEffect(() => {
    if (!onQuery || !open) return;
    const t = setTimeout(() => onQuery(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q, open, onQuery]);

  const pick = (o: SearchOption) => { onChange(o.value); setSelectedLabel(o.value === '' ? '' : o.label); setOpen(false); setQ(''); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(i => Math.min(i + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && open && list[active]) { e.preventDefault(); pick(list[active]); }
    else if (e.key === 'Escape') { setOpen(false); setQ(''); }
  };

  return (
    <div ref={box} className="position-relative flex-grow-1" style={{ minWidth: 0 }}>
      <input id={id} className="form-control" role="combobox" aria-expanded={open} aria-autocomplete="list" autoComplete="off" disabled={disabled}
        placeholder={placeholder} value={open ? q : selectedLabel}
        onFocus={() => setOpen(true)} onChange={e => { setQ(e.target.value); setOpen(true); }} onKeyDown={onKey} />
      {open && (
        <ul className="list-group position-absolute w-100 shadow-sm" role="listbox" style={{ zIndex: 30, maxHeight: 240, overflowY: 'auto', top: '100%', marginTop: 2 }}>
          {list.length === 0
            ? <li className="list-group-item text-muted small">No match for “{q}”</li>
            : list.map((o, i) => (
              <li key={String(o.value) || 'none'} role="option" aria-selected={String(o.value) === String(value)}
                className={`list-group-item list-group-item-action py-2 ${i === active ? 'active' : ''}`} style={{ cursor: 'pointer', fontSize: '0.9rem' }}
                onMouseEnter={() => setActive(i)} onMouseDown={e => { e.preventDefault(); pick(o); }}>
                {o.label}{o.hint && <span className="ms-2 opacity-75 small">{o.hint}</span>}
              </li>))}
        </ul>
      )}
    </div>
  );
}
