import "./_group.css";

const mascotUrl = "/__mockup/images/brand/runway-msc-bigfoot-decal-144.webp";

export function Current() {
  return (
    <div className="archon-site">
      <header className="site-header relative z-20 mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-3 py-3 sm:px-5 sm:py-5">
        <a href="#top" className="brand-mark inline-flex min-h-12 items-center gap-3" aria-label="Archon home">
          <span className="brand-monogram grid h-10 w-10 place-items-center font-code text-[15px]">A</span>
          <span className="text-[17px] font-semibold tracking-[-.04em]">archon<span className="text-morgan-yellow">.</span></span>
          <span className="header-mascot-track" aria-hidden="true">
            <img className="header-mascot" src={mascotUrl} alt="" draggable={false} />
          </span>
        </a>
        <div className="order-2 ml-auto flex shrink-0 items-center gap-2">
          <button className="access-button" type="button">Aa&nbsp; Access&nbsp;⌄</button>
          <button className="launch-button" type="button">Launch menu&nbsp; ☰</button>
        </div>
      </header>
      <main id="top">
        <section className="hero-section mx-auto max-w-[1440px] px-5 pb-12 pt-9" aria-labelledby="current-title">
          <p className="eyebrow font-code">● &nbsp; Independent experiment · iPhone-first question</p>
          <h1 id="current-title" className="hero-title font-editorial">
            Agentic software
            <br />
            <em>you can inspect.</em>
          </h1>
          <p className="hero-copy">
            What changes when AI has to fit one phone’s memory, heat, and battery?
            Archon is local-first, human-governed software designed to process
            information, reason, and propose actions within deterministic rules.
            Its language model is one component, not the whole system. This
            preview shows small prototypes—not a complete agent.
          </p>
          <div className="battery-note">
            <strong className="font-code">BATTERY IS TRUTH</strong>
            <p>
              The aim is to use less energy for each small piece of text Archon
              generates. We have not measured this on an iPhone.
            </p>
          </div>
          <div className="old-actions">
            <a href="#plain-language">Read the beginner guide ↘</a>
            <a href="#public-demo">Try the text generator ↘</a>
          </div>
        </section>
      </main>
      <button className="chat-float" type="button" aria-label="Open local chat">
        <span className="chat-mark">A</span> Chat <span className="chat-dot" />
      </button>
      <style>{`
        .site-header { border-bottom: 1px solid var(--morgan-line); }
        .brand-mark { color: var(--c64-white); text-decoration: none; }
        .brand-monogram { border: 1px solid var(--c64-cyan); color: var(--c64-cyan); background: var(--c64-blue); box-shadow: 3px 3px 0 var(--c64-dark-grey); }
        .header-mascot-track { position: relative; flex: 0 0 88px; width: 88px; height: 52px; overflow: hidden; }
        .header-mascot { position: absolute; left: 0; top: 50%; width: 84px; height: 48px; object-fit: contain; transform: translateY(-50%); opacity: 0; animation: mascot 5s 1s ease-in-out 1 both; }
        @keyframes mascot { 0%,15% { left: 0; opacity: 1; } 88% { opacity: 1; } 100% { left: 100%; opacity: 0; } }
        .access-button,.launch-button { min-height: 48px; border: 1px solid var(--morgan-line) !important; background: #000; padding: .5rem .75rem; color: var(--c64-white); font-weight: 650 !important; white-space: nowrap; }
        .hero-section { padding-top: 2.25rem; }
        .eyebrow { color: var(--c64-cyan); font-size: .72rem; letter-spacing: .17em; text-transform: uppercase; }
        .hero-title { margin: 2.5rem 0 1.4rem; color: var(--c64-yellow); font-size: clamp(3.1rem, 11.8vw, 5rem); line-height: .91; letter-spacing: -.055em; }
        .hero-title em { color: var(--c64-cyan); font-weight: 400; }
        .hero-copy { max-width: 34rem; color: var(--c64-light-grey); font-size: 1.08rem; line-height: 1.7; }
        .battery-note { margin-top: 1.5rem; border-left: 2px solid var(--c64-yellow); padding-left: 1rem; color: var(--c64-light-grey); }
        .battery-note strong { color: var(--c64-yellow); font-size: .72rem; letter-spacing: .15em; }
        .battery-note p { margin: .5rem 0 0; }
        .old-actions { display: grid; gap: .75rem; margin-top: 2rem; }
        .old-actions a { display: flex; min-height: 52px; align-items: center; justify-content: space-between; border: 1px solid var(--c64-yellow); background: var(--c64-yellow); padding: .75rem 1rem; color: #000; font-size: .9rem; font-weight: 700; text-decoration: none; }
        .old-actions a + a { background: transparent; color: var(--c64-cyan); border-color: var(--c64-cyan); }
        .chat-float { position: fixed; z-index: 60; right: .65rem; bottom: .65rem; display: flex; align-items: center; gap: .45rem; min-height: 48px; border: 1px solid var(--c64-cyan) !important; background: var(--c64-blue); padding: .45rem .6rem; box-shadow: 4px 4px 0 var(--morgan-line); }
        .chat-mark { display: grid; width: 29px; height: 29px; place-items: center; border: 1px solid var(--c64-cyan); color: var(--c64-yellow); font-family: var(--app-font-mono); }
        .chat-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--c64-yellow); }
        @media (prefers-reduced-motion: reduce) { .header-mascot { opacity: 1; animation: none; } }
      `}</style>
    </div>
  );
}
