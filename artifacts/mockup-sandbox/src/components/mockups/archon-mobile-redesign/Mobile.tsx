import "./_group.css";

const bigfootUrl = "/__mockup/images/brand/runway-msc-bigfoot-decal-144.webp";

const destinations = [
  {
    number: "01",
    title: "Run Archon",
    href: "#public-demo",
    detail: "Public text generation · Replit + internet",
    tone: "yellow",
  },
  {
    number: "02",
    title: "Explore Anchor",
    href: "/math/#anchor-title",
    detail: "Static formula notes · unresolved",
    tone: "cyan",
  },
  {
    number: "03",
    title: "Device Lab",
    href: "#benchmark-lab",
    detail: "Browser comparisons · phone tests manual",
    tone: "cyan",
  },
  {
    number: "04",
    title: "Inspect Ledger",
    href: "/math/#ledger",
    detail: "Static evidence ledger",
    tone: "coral",
  },
];

export function Mobile() {
  return (
    <div className="archon-mobile">
      <header className="mobile-header" id="top">
        <a className="mobile-brand" href="#top" aria-label="Archon home">
          <span className="mobile-monogram" aria-hidden="true">A</span>
          <span className="mobile-wordmark">archon<span>.</span></span>
        </a>
        <span className="header-index">FIELD NOTE&nbsp; / &nbsp;01</span>
      </header>

      <main>
        <section className="mobile-hero" aria-labelledby="mobile-title">
          <div className="hero-kicker">
            <span className="status-pip" aria-hidden="true" />
            INDEPENDENT EXPERIMENT <span className="kicker-divider">/</span> IPHONE-FIRST
          </div>
          <h1 id="mobile-title">Intelligence<br />under constraint.</h1>
          <p className="hero-subtitle">One device. Open mathematics.<br className="small-break" /> Human authority.</p>
          <p className="hero-question">Can we build useful AI that runs locally, consumes fewer resources and shows its work?</p>

          <figure className="bigfoot-panel">
            <div className="art-topline">
              <span>LOCAL / HUMAN-GOVERNED</span>
              <span className="art-coordinate">ARCHON&nbsp; 01—A</span>
            </div>
            <div className="art-field" aria-hidden="true">
              <span className="art-orbit orbit-one" />
              <span className="art-orbit orbit-two" />
              <span className="art-cross cross-one">+</span>
              <span className="art-cross cross-two">+</span>
              <img src={bigfootUrl} alt="Bigfoot decal, Archon's field companion" />
              <span className="art-label">UNFINISHED<br />ON PURPOSE</span>
            </div>
            <figcaption>
              <span>SMALL SYSTEMS, VISIBLE LIMITS</span>
              <span className="figcaption-mark">A / 01</span>
            </figcaption>
          </figure>
        </section>

        <nav className="destination-section" aria-label="Explore Archon">
          <div className="section-heading">
            <span className="section-label">START HERE</span>
            <span className="section-count">04 PATHS</span>
          </div>
          <div className="destination-list">
            {destinations.map((destination) => (
              <a
                className={`destination destination-${destination.tone}`}
                href={destination.href}
                key={destination.number}
              >
                <span className="destination-number">{destination.number}</span>
                <span className="destination-copy">
                  <strong>{destination.title}</strong>
                  <small>{destination.detail}</small>
                </span>
                <span className="destination-arrow" aria-hidden="true">↗</span>
              </a>
            ))}
          </div>
          <p className="destination-note">Run Archon is real public text generation hosted on Replit. It needs an internet connection and does not run on this phone.</p>
        </nav>

        <section className="evidence-section" aria-labelledby="evidence-title">
          <div className="section-heading">
            <span className="section-label" id="evidence-title">EVIDENCE / RIGHT NOW</span>
            <span className="section-count">STATUS 03</span>
          </div>
          <dl className="evidence-list">
            <div className="evidence-row">
              <dt><span className="evidence-symbol" aria-hidden="true">↓</span>WEIGHT FILE</dt>
              <dd><strong>71.8% smaller</strong><span>vs F32 · storage only</span></dd>
            </div>
            <div className="evidence-row">
              <dt><span className="evidence-symbol evidence-coral" aria-hidden="true">#</span>2B CANDIDATE</dt>
              <dd><strong>Counted, not trained</strong><span>Shape count; no model claim</span></dd>
            </div>
            <div className="evidence-row">
              <dt><span className="evidence-symbol" aria-hidden="true">○</span>PHYSICAL IPHONE</dt>
              <dd><strong>Validation pending</strong><span>No device energy or speed claim</span></dd>
            </div>
          </dl>
          <p className="runtime-caveat">The current browser runtime dequantizes weights to floating point. A smaller file does not establish faster or lower-energy computation.</p>
        </section>

        <footer className="mobile-footer">
          <span className="footer-mark">A.</span>
          <span>PROPOSALS ARE NOT PERMISSIONS.<br />EVIDENCE STAYS VISIBLE.</span>
          <a href="#top" aria-label="Back to top">↑</a>
        </footer>
      </main>

      <style>{`
        .archon-mobile {
          --mobile-bg: #000;
          --mobile-panel: #090b13;
          --mobile-ink: #f4f5f1;
          --mobile-muted: #a5a9ad;
          --mobile-line: #41454b;
          --mobile-yellow: #b8c76f;
          --mobile-cyan: #70a4b2;
          --mobile-blue: #352879;
          --mobile-coral: #c77968;
          width: 100%;
          min-height: 100dvh;
          overflow: hidden;
          background: var(--mobile-bg);
          color: var(--mobile-ink);
          font-family: var(--app-font-sans);
          line-height: 1.55;
        }
        .archon-mobile *, .archon-mobile *::before, .archon-mobile *::after { box-sizing: border-box; }
        .archon-mobile a { color: inherit; }
        .mobile-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          min-height: 68px;
          padding: 10px clamp(17px, 5vw, 25px);
          border-bottom: 1px solid var(--mobile-line);
        }
        .mobile-brand {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          min-height: 48px;
          text-decoration: none;
        }
        .mobile-monogram {
          display: grid;
          width: 38px;
          height: 38px;
          place-items: center;
          border: 1px solid var(--mobile-cyan);
          background: var(--mobile-blue);
          box-shadow: 3px 3px 0 var(--mobile-line);
          color: var(--mobile-cyan);
          font-family: var(--app-font-mono);
          font-size: 15px;
        }
        .mobile-wordmark { font-size: 17px; font-weight: 650; letter-spacing: -.04em; }
        .mobile-wordmark span { color: var(--mobile-yellow); }
        .header-index, .hero-kicker, .art-topline, .bigfoot-panel figcaption,
        .section-label, .section-count, .destination-number, .evidence-row dt,
        .mobile-footer, .art-label {
          font-family: var(--app-font-mono);
        }
        .header-index { color: var(--mobile-muted); font-size: 10px; letter-spacing: .1em; }
        .mobile-hero, .destination-section, .evidence-section, .mobile-footer {
          width: min(100%, 620px);
          margin-inline: auto;
          padding-inline: clamp(17px, 5vw, 25px);
        }
        .mobile-hero { padding-top: 22px; }
        .hero-kicker {
          display: flex;
          align-items: center;
          gap: 7px;
          color: var(--mobile-cyan);
          font-size: 9px;
          letter-spacing: .09em;
          line-height: 1.5;
        }
        .status-pip { width: 7px; height: 7px; flex: 0 0 7px; border-radius: 50%; background: var(--mobile-yellow); }
        .kicker-divider { color: var(--mobile-coral); }
        .mobile-hero h1 {
          max-width: 540px;
          margin: 15px 0 9px;
          color: var(--mobile-yellow);
          font-size: clamp(2.4rem, 10.2vw, 4.1rem);
          font-weight: 730;
          letter-spacing: -.065em;
          line-height: 1.02;
          text-wrap: balance;
        }
        .hero-subtitle {
          margin: 0;
          color: var(--mobile-cyan);
          font-size: clamp(1.05rem, 4.5vw, 1.3rem);
          font-weight: 620;
          letter-spacing: -.025em;
          line-height: 1.38;
        }
        .hero-question {
          max-width: 490px;
          margin: 12px 0 17px;
          color: var(--mobile-ink);
          font-size: 15px;
          line-height: 1.62;
        }
        .bigfoot-panel {
          margin: 0;
          border: 1px solid #6559a1;
          background: var(--mobile-blue);
          box-shadow: 5px 5px 0 #292b31;
        }
        .art-topline, .bigfoot-panel figcaption {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          color: var(--mobile-ink);
          font-size: 8px;
          letter-spacing: .08em;
        }
        .art-topline { padding: 10px 11px 0; }
        .art-coordinate, .figcaption-mark { color: var(--mobile-yellow); }
        .art-field {
          position: relative;
          display: grid;
          min-height: 144px;
          place-items: center;
          overflow: hidden;
          isolation: isolate;
        }
        .art-field::before {
          position: absolute;
          z-index: -1;
          width: 116px;
          height: 116px;
          border: 1px solid #8178b7;
          border-radius: 50%;
          background: #6559a1;
          content: "";
        }
        .art-field::after {
          position: absolute;
          z-index: -2;
          inset: 18px 11px;
          border: 1px dashed rgb(216 220 231 / .28);
          content: "";
        }
        .art-field img {
          z-index: 1;
          display: block;
          width: min(58%, 190px);
          height: 136px;
          object-fit: contain;
          filter: drop-shadow(3px 4px 0 rgb(0 0 0 / .22));
        }
        .art-orbit { position: absolute; z-index: -1; border: 1px solid rgb(184 199 111 / .55); border-radius: 50%; }
        .orbit-one { width: 170px; height: 72px; transform: rotate(-22deg); }
        .orbit-two { width: 205px; height: 93px; transform: rotate(27deg); border-color: rgb(112 164 178 / .5); }
        .art-cross { position: absolute; color: var(--mobile-yellow); font: 13px var(--app-font-mono); }
        .cross-one { top: 19px; left: 19%; }
        .cross-two { right: 18%; bottom: 15px; color: var(--mobile-cyan); }
        .art-label {
          position: absolute;
          right: 9px;
          bottom: 12px;
          color: var(--mobile-ink);
          font-size: 7px;
          line-height: 1.4;
          letter-spacing: .08em;
          text-align: right;
        }
        .bigfoot-panel figcaption { border-top: 1px solid #8178b7; padding: 8px 11px; }
        .destination-section { padding-top: 22px; }
        .section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          border-bottom: 1px solid var(--mobile-line);
          padding-bottom: 8px;
        }
        .section-label { color: var(--mobile-yellow); font-size: 10px; letter-spacing: .13em; }
        .section-count { color: var(--mobile-muted); font-size: 9px; letter-spacing: .08em; }
        .destination-list { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding-top: 9px; }
        .destination {
          display: grid;
          grid-template-columns: 25px minmax(0, 1fr) 14px;
          align-items: start;
          gap: 7px;
          min-height: 76px;
          border: 1px solid var(--mobile-line);
          background: var(--mobile-panel);
          padding: 10px 8px;
          text-decoration: none;
          transition: transform .16s ease, border-color .16s ease;
        }
        .destination:hover { transform: translateY(-2px); border-color: var(--mobile-cyan); }
        .destination-yellow { border-top: 2px solid var(--mobile-yellow); }
        .destination-cyan { border-top: 2px solid var(--mobile-cyan); }
        .destination-coral { border-top: 2px solid var(--mobile-coral); }
        .destination-number { padding-top: 2px; color: var(--mobile-muted); font-size: 9px; }
        .destination-copy { display: grid; min-width: 0; gap: 3px; }
        .destination-copy strong { font-size: 13px; line-height: 1.25; }
        .destination-copy small { color: var(--mobile-muted); font-size: 10px; line-height: 1.35; }
        .destination-arrow { justify-self: end; color: var(--mobile-yellow); font-size: 14px; line-height: 1; }
        .destination-note {
          margin: 10px 0 0;
          border-left: 2px solid var(--mobile-cyan);
          padding: 1px 0 1px 9px;
          color: var(--mobile-muted);
          font-size: 11px;
          line-height: 1.5;
        }
        .evidence-section { padding-top: 22px; }
        .evidence-list { margin: 0; }
        .evidence-row {
          display: grid;
          grid-template-columns: minmax(105px, .8fr) minmax(0, 1.2fr);
          gap: 12px;
          border-bottom: 1px solid var(--mobile-line);
          padding: 11px 0;
        }
        .evidence-row dt {
          display: flex;
          align-items: flex-start;
          gap: 7px;
          padding-top: 2px;
          color: var(--mobile-muted);
          font-size: 9px;
          letter-spacing: .04em;
          line-height: 1.4;
        }
        .evidence-symbol { color: var(--mobile-cyan); font-size: 13px; line-height: 1; }
        .evidence-coral { color: var(--mobile-coral); }
        .evidence-row dd { display: grid; gap: 2px; margin: 0; }
        .evidence-row dd strong { color: var(--mobile-ink); font-size: 13px; line-height: 1.35; }
        .evidence-row:first-child dd strong { color: var(--mobile-yellow); }
        .evidence-row dd span { color: var(--mobile-muted); font-size: 10px; line-height: 1.4; }
        .runtime-caveat {
          margin: 12px 0 0;
          background: #101118;
          padding: 10px 11px;
          color: var(--mobile-muted);
          font-size: 11px;
          line-height: 1.55;
        }
        .mobile-footer {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-top: 22px;
          border-top: 1px solid var(--mobile-line);
          padding-top: 14px;
          padding-bottom: max(18px, env(safe-area-inset-bottom));
          color: var(--mobile-muted);
          font-size: 8px;
          letter-spacing: .08em;
          line-height: 1.6;
        }
        .footer-mark { color: var(--mobile-yellow); font-size: 17px; font-weight: 700; }
        .mobile-footer a {
          display: grid;
          width: 36px;
          height: 36px;
          margin-left: auto;
          place-items: center;
          border: 1px solid var(--mobile-line);
          color: var(--mobile-cyan);
          font-size: 17px;
          text-decoration: none;
        }
        @media (max-width: 360px) {
          .destination-list { grid-template-columns: 1fr; }
          .destination { min-height: 62px; }
          .hero-kicker { font-size: 8px; letter-spacing: .05em; }
          .header-index { font-size: 9px; }
        }
        @media (min-width: 600px) {
          .mobile-hero { padding-top: 32px; }
          .art-field { min-height: 190px; }
          .art-field img { height: 175px; }
          .destination { min-height: 84px; padding: 13px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .destination { transition: none; }
        }
      `}</style>
    </div>
  );
}
