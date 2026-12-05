// QA-055: /student-id/<number> was the QR format for a few hours on 2026-11-16. It looked students up
// by sequential id through a public API that exposed every child's personal data, so that API was
// removed. Current ID cards use /verify/<token>. Old links now show this notice instead.
export default function StudentIdCard() {
  return (
    <main style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#F5F3FF', padding: '1.5rem' }}>
      <div style={{ maxWidth: 420, textAlign: 'center' }}>
        <p style={{ color: '#E53935', fontWeight: 700, fontSize: '1.1rem', marginBottom: '0.5rem' }}>
          This QR code is no longer valid.
        </p>
        <p style={{ color: '#475569' }}>
          Please contact the school to get an updated ID card.
        </p>
      </div>
    </main>
  );
}
