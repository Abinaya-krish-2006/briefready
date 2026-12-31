import StatusBadge from '../components/StatusBadge.jsx';

export default function HomePage({ onStart }) {
  return (
    <div className="container">
      <section className="hero-section">
        <div className="hero-content">
          <span className="hero-kicker">BRIEFREADY</span>
          <h1 className="hero-title">Turn unclear requests into clear project briefs.</h1>
          <p className="hero-subtitle">
            Understand client requirements, identify missing details and prepare better project
            plans.
          </p>
          <div className="hero-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={onStart}>
              Start Analysing
            </button>
          </div>
          <p className="hero-note">
            No database storage. Client messages are analysed directly with the configured AI
            provider and every quote is checked word-for-word against the original text.
          </p>
        </div>
      </section>

      <section className="how-section" aria-label="How BRIEFREADY works">
        <h2 className="section-heading">How it works</h2>
        <p className="section-lead">
          Three straightforward steps to move from vague messages to a confirmed project brief.
        </p>

        <div className="steps-grid">
          <div className="step-item">
            <span className="step-number">01</span>
            <h3 className="step-title">Paste the client request</h3>
            <p className="step-desc">
              Drop in an email, chat message, or meeting note—including mixed Tamil-English
              (Tanglish) messages—and run the analysis.
            </p>
          </div>

          <div className="step-item">
            <span className="step-number">02</span>
            <h3 className="step-title">Verify quotes and gaps</h3>
            <p className="step-desc">
              Review every requirement grouped as Confirmed, Unclear, or Missing. Click any item
              to highlight its exact phrase in the original message and send impact-ranked
              questions.
            </p>
          </div>

          <div className="step-item">
            <span className="step-number">03</span>
            <h3 className="step-title">Refine and update the brief</h3>
            <p className="step-desc">
              Edit the structured brief, copy or download it, and review client replies side by
              side—accepting only the changes you approve.
            </p>
          </div>
        </div>

        <div className="legend-strip" aria-label="Requirement status labels">
          <div className="legend-item">
            <StatusBadge status="CONFIRMED" />
            <p>Clearly stated in the original message with a verified exact quotation.</p>
          </div>
          <div className="legend-item">
            <StatusBadge status="UNCLEAR" />
            <p>Mentioned, but vague, incomplete, or contradicting another statement.</p>
          </div>
          <div className="legend-item">
            <StatusBadge status="MISSING" />
            <p>Important project detail left out. Never given an invented quotation.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
