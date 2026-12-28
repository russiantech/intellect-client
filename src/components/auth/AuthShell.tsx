import { Link } from 'react-router-dom';


export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-layout">
      <div className="auth-left">
        <div style={{ position: 'relative', zIndex: 1 }}>
          {/* logo */}
          
          <Link to="/" aria-label="Intellect home" className="d-inline-flex align-items-center text-white text-decoration-none mb-4" style={{ gap: '0.75rem' }}>
            <span style={{ width: '3.25rem', height: '3.25rem', borderRadius: '50%', background: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 10px rgba(0,0,0,.18)', flexShrink: 0 }}>
              <img src="/assets/images/logos/favicon.svg" alt="" style={{ width: '2rem', height: '2rem' }} />
            </span>
            <span className="display-3 fw-bold" style={{ fontFamily: 'var(--font-heading)', fontSize: '2.5rem', lineHeight: 1 }}>Intellect</span>
          </Link>
          <p className="text-white opacity-75 mb-4">Your Digital Learning Companion</p>
          <p className="text-white opacity-75" style={{ fontSize: '0.875rem', maxWidth: 360 }}>
            Don't worry — it happens to the best of us. We'll help you get back in safely.
          </p>
        </div>
      </div>
      <div className="auth-right">{children}</div>
    </div>
  );
}





