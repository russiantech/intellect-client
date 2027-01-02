/** Small badges that show how someone enrolled (mode and source). */
export function ModeBadge({ mode }: { mode?: string }) {
  const led = mode === 'instructor_led';
  return (
    <span className={`badge ${led ? 'bg-warning text-dark' : 'bg-secondary'}`} style={{ fontSize: '0.68rem' }}>
      <i className={`bi ${led ? 'bi-person-video3' : 'bi-clock-history'} me-1`} />
      {led ? 'Instructor-led' : 'Self-paced'}
    </span>
  );
}

const SOURCE_LABEL: Record<string, string> = { free: 'Free', paid: 'Paid', admin: 'Admin assigned', path: 'Via path' };

export function SourceBadge({ source }: { source?: string | null }) {
  if (!source) return null;
  return <span className="badge bg-light text-dark border" style={{ fontSize: '0.68rem' }}>{SOURCE_LABEL[source] || source}</span>;
}

export function PurchaseBadge({ type, label }: { type?: string; label?: string }) {
  const cls = type === 'enrolment_instructor_led' ? 'bg-warning text-dark'
    : type === 'instructor_led_upgrade' ? 'bg-info text-dark'
    : type === 'enrolment_self_paced' ? 'bg-secondary' : 'bg-light text-dark border';
  return <span className={`badge ${cls}`} style={{ fontSize: '0.68rem' }}>{label || '—'}</span>;
}

