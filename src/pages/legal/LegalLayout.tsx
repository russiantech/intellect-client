import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';

export interface LegalSection { id: string; title: string; body: ReactNode }

interface Props {
  title: string;
  intro: string;
  updated: string;
  sections: LegalSection[];
  sibling: { to: string; label: string };
}

/** Shared, responsive layout for Terms / Privacy — uses the app's own card + token styles. */
export default function LegalLayout({ title, intro, updated, sections, sibling }: Props) {
  return (
    <div className="fade-in">
      <div className="rounded-3 mb-4 p-4 p-md-5 text-white" style={{ background: 'linear-gradient(135deg,var(--primary) 0%,#3b1aa8 100%)' }}>
        <h1 className="fw-bold mb-2" style={{ fontSize: 'clamp(1.6rem,4vw,2.3rem)', fontFamily: 'var(--font-heading)' }}>{title}</h1>
        <p className="opacity-75 mb-2" style={{ maxWidth: 680, lineHeight: 1.7 }}>{intro}</p>
        <small className="opacity-75"><i className="bi bi-clock-history me-1" />Last updated: {updated}</small>
      </div>

      <div className="row g-4">
        <aside className="col-lg-3 d-none d-lg-block">
          <nav className="card p-3 position-sticky" style={{ top: 90 }} aria-label="Contents">
            <div className="fw-700 mb-2" style={{ fontSize: '0.8rem' }}>On this page</div>
            <ul className="list-unstyled mb-3" style={{ fontSize: '0.8rem' }}>
              {sections.map((s, i) => (
                <li key={s.id} className="mb-1"><a href={`#${s.id}`} className="text-decoration-none text-muted">{i + 1}. {s.title}</a></li>
              ))}
            </ul>
            <Link to={sibling.to} className="btn btn-sm btn-outline-primary">{sibling.label}</Link>
          </nav>
        </aside>

        <article className="col-lg-9">
          <div className="card p-4 p-md-5">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="mb-4" style={{ scrollMarginTop: 90 }}>
                <h2 className="fw-700 mb-2" style={{ fontSize: '1.1rem' }}>{i + 1}. {s.title}</h2>
                <div className="text-muted" style={{ fontSize: '0.9rem', lineHeight: 1.8 }}>{s.body}</div>
              </section>
            ))}
            <hr />
            <p className="mb-0 text-muted" style={{ fontSize: '0.85rem' }}>
              Questions about this document? Reach us through the <Link to="/about">contact options on our About page</Link>.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}
