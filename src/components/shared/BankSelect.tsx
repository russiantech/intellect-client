import { useEffect, useMemo, useRef, useState } from 'react';

interface Bank { code: string; name: string }
interface Props {
  banks: Bank[];
  value: string;                       // selected bank code
  onChange: (code: string) => void;
  placeholder?: string;
  id?: string;
}

/** Searchable bank picker: type to filter, arrow keys + Enter to choose, Esc to close. */
export default function BankSelect({ banks, value, onChange, placeholder = 'Search bank…', id }: Props) {
  const selected = banks.find(b => b.code === value);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? banks.filter(b => b.name.toLowerCase().includes(t)) : banks;
  }, [banks, q]);

  useEffect(() => { setActive(0); }, [q, open]);
  useEffect(() => {
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) { setOpen(false); setQ(''); } };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, []);

  const pick = (b: Bank) => { onChange(b.code); setOpen(false); setQ(''); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(i => Math.min(i + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && open && list[active]) { e.preventDefault(); pick(list[active]); }
    else if (e.key === 'Escape') { setOpen(false); setQ(''); }
  };

  return (
    <div ref={box} className="position-relative">
      <input
        id={id} className="form-control" role="combobox" aria-expanded={open} aria-autocomplete="list" autoComplete="off"
        placeholder={placeholder}
        value={open ? q : (selected?.name || '')}
        onFocus={() => setOpen(true)}
        onChange={e => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={onKey}
      />
      {open && (
        <ul className="list-group position-absolute w-100 shadow-sm" role="listbox"
            style={{ zIndex: 20, maxHeight: 240, overflowY: 'auto', top: '100%', marginTop: 2 }}>
          {list.length === 0
            ? <li className="list-group-item text-muted small">No bank matches “{q}”</li>
            : list.map((b, i) => (
              <li key={b.code} role="option" aria-selected={b.code === value}
                  className={`list-group-item list-group-item-action py-2 ${i === active ? 'active' : ''}`}
                  style={{ cursor: 'pointer', fontSize: '0.9rem' }}
                  onMouseEnter={() => setActive(i)} onMouseDown={e => { e.preventDefault(); pick(b); }}>
                {b.name}
              </li>))}
        </ul>
      )}
    </div>
  );
}
