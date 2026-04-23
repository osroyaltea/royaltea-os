import { useEffect } from 'react';

const pageStyle = {
  minHeight: '100vh',
  margin: 0,
  padding: '32px 20px',
  backgroundColor: '#dfddd4',
  color: '#000000',
  fontFamily: 'Courier New, Courier, monospace',
} as const;

const shellStyle = {
  maxWidth: 760,
  margin: '0 auto',
  border: '2px solid #000000',
  backgroundColor: '#f4f1e8',
  padding: 24,
} as const;

const panelStyle = {
  border: '2px solid #000000',
  padding: 20,
  backgroundColor: '#ebe7dc',
} as const;

const linkStyle = {
  display: 'inline-block',
  marginTop: 18,
  border: '2px solid #000000',
  backgroundColor: '#000000',
  color: '#f8f6ef',
  padding: '12px 16px',
  textDecoration: 'none',
  textTransform: 'uppercase' as const,
  letterSpacing: '0.08em',
} as const;

export default function SuccessPage() {
  useEffect(() => {
    localStorage.setItem('paid', 'true');
  }, []);

  return (
    <main style={pageStyle}>
      <div style={shellStyle}>
        <section style={panelStyle}>
          <div style={{ fontSize: 12, letterSpacing: '0.12em', marginBottom: 10 }}>
            INTERNAL SYSTEM PANEL // PAYMENT NODE
          </div>
          <h1 style={{ margin: 0, fontSize: 28, letterSpacing: '0.08em' }}>RECORD VERIFIED</h1>
          <p style={{ margin: '12px 0 0', fontSize: 13, letterSpacing: '0.08em' }}>
            Verification complete. Export privileges granted.
          </p>
          <div
            style={{
              marginTop: 16,
              paddingTop: 12,
              borderTop: '1px solid #000000',
              fontSize: 12,
              lineHeight: 1.6,
            }}
          >
            <div>FORM STATUS: READY</div>
            <div>RECORD STATUS: VERIFIED</div>
          </div>
          <a href="/" style={linkStyle}>
            Return to Record Console
          </a>
          <div style={{ marginTop: 14, fontSize: 11, letterSpacing: '0.08em' }}>SESSION CLOSED</div>
        </section>
      </div>
    </main>
  );
}
