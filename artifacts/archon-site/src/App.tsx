import { ArrowDownRight, ArrowUpRight, BookOpen, Check, Code2, FileText, Github, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PublicDemo } from '@/components/public-demo';
import { EvidencePilotPreview } from '@/components/evidence-pilot-preview';
import { ProjectExplainer } from '@/components/project-explainer';

const repo = 'https://github.com/brogrizzly/archon-llm';
const docs = [
  { number: '01', title: 'Project README', detail: 'Scope, principles & reproducibility', href: `${repo}/blob/main/README.md`, icon: BookOpen },
  { number: '02', title: 'Anchor mathematics', detail: 'The source equation, preserved', href: `${repo}/blob/main/docs/anchor-mathematics.md`, icon: FileText },
  { number: '03', title: 'Math documents', detail: 'Browse the repository docs index', href: `${repo}/tree/main/docs`, icon: FileText },
  { number: '04', title: '4LO math scan', detail: 'A scoped, read-only review', href: `${repo}/blob/main/docs/4lo-math-scan.md`, icon: FileText },
  { number: '05', title: 'Works Cited · MLA 9', detail: 'Sources and attribution', href: `${repo}/blob/main/docs/works-cited.md`, icon: BookOpen },
];

function Mark() {
  return (
    <a href="#top" className="brand-mark inline-flex items-center gap-3" aria-label="Archon home" data-testid="link-archon-home">
      <span className="brand-monogram grid h-10 w-10 place-items-center font-code text-[15px]">A</span>
      <span className="text-[17px] font-semibold tracking-[-.04em]">archon<span className="text-morgan-yellow">.</span></span>
    </a>
  );
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMenu = () => setMenuOpen(false);
  const focusEvidencePilot = () => {
    requestAnimationFrame(() => {
      const target = document.getElementById('evidence-pilot');
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
  };
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    let targetId = hash;
    try {
      targetId = decodeURIComponent(hash);
    } catch {
      return;
    }
    requestAnimationFrame(() => {
      const target = document.getElementById(targetId);
      target?.scrollIntoView({ block: 'start' });
      if (targetId === 'evidence-pilot' && target instanceof HTMLElement) {
        target.focus({ preventScroll: true });
      }
    });
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [menuOpen]);
  return (
    <div id="top" className="archon-site min-h-[100dvh] bg-morgan-page text-morgan-ink">
      <a href="#main" className="sr-only z-50 rounded bg-morgan-blue px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      <header className="site-header relative z-20 mx-auto flex max-w-[1440px] items-center justify-between px-5 py-5 md:px-12 lg:px-[7.4%]">
        <Mark />
        <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
          <a className="nav-link" href="#approach">Approach</a>
          <a className="nav-link" href="#plain-language">Archon, explained</a>
          <a className="nav-link" href="#research">Research</a>
          <a className="nav-link" href="#use-archon">Use Archon</a>
          <a className="button-primary inline-flex items-center gap-2 rounded-sm bg-morgan-yellow px-5 py-3 text-sm font-medium text-morgan-ink transition-colors focus-visible:outline-offset-4" href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer" data-testid="link-readme-nav">Read the project <ArrowUpRight size={15} /></a>
        </nav>
        <button type="button" ref={menuButtonRef} aria-controls="mobile-navigation" className="grid h-12 w-12 place-items-center rounded-full border border-morgan-line md:hidden" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} data-testid="button-menu">{menuOpen ? <X size={19} /> : <Menu size={19} />}</button>
        {menuOpen && <nav id="mobile-navigation" aria-label="Mobile navigation" className="absolute left-4 right-4 top-[76px] flex flex-col gap-1 rounded-xl border border-morgan-line bg-morgan-panel p-3 shadow-xl md:hidden">
          {[['Approach', '#approach'], ['Archon, explained', '#plain-language'], ['Research', '#research'], ['Use Archon', '#use-archon'], ['Evidence pilot', '#evidence-pilot'], ['Project README', `${repo}/blob/main/README.md`]].map(([label, href]) => <a key={label} className="rounded-lg px-4 py-3 text-sm hover:bg-morgan-blue" href={href} onClick={() => { closeMenu(); if (href === '#evidence-pilot') focusEvidencePilot(); }}>{label}</a>)}
        </nav>}
      </header>

      <main id="main" tabIndex={-1}>
        <section className="hero-section relative mx-auto max-w-[1440px] px-5 pb-16 pt-9 md:px-12 md:pb-24 md:pt-14 lg:px-[7.4%]" aria-labelledby="hero-title">
          <div className="relative grid items-center gap-12 md:grid-cols-[1.1fr_.9fr] md:gap-8">
            <div className="max-w-[720px]">
              <p className="mb-6 inline-flex items-center gap-2 font-code text-[12px] uppercase tracking-[.2em] text-morgan-cyan"><span className="h-2 w-2 rounded-full bg-morgan-yellow" /> Open research · Prototype stage</p>
              <h1 id="hero-title" className="hero-title font-editorial text-[clamp(3.5rem,7.6vw,7rem)] leading-[.91] tracking-[-.055em]">A model you<br /><em className="font-normal text-morgan-cyan">can inspect.</em></h1>
              <p className="mt-7 max-w-[490px] text-[17px] leading-[1.75] text-morgan-muted md:text-[19px]">Archon is an open-source language-model project. Its mathematical foundation, Anchor, is documented in the open—alongside what is known, what is proposed, and what is still unresolved.</p>
              <div className="mt-9 flex flex-wrap gap-3">
                <a href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer" className="button-primary inline-flex items-center gap-3 rounded-sm bg-morgan-yellow px-6 py-4 text-sm font-semibold text-morgan-ink" data-testid="link-project-readme">Explore the project <ArrowUpRight size={16} /></a>
                <a href="#research" className="button-secondary inline-flex items-center gap-3 rounded-sm border border-morgan-line px-6 py-4 text-sm font-semibold" data-testid="link-research">Browse the research <ArrowDownRight size={16} /></a>
                <a href="#evidence-pilot" onClick={focusEvidencePilot} className="button-secondary inline-flex items-center gap-3 rounded-sm border border-morgan-line px-6 py-4 text-sm font-semibold" data-testid="link-evidence-pilot-hero">Try the evidence pilot <ArrowDownRight size={16} /></a>
              </div>
            </div>
            <figure className="bigfoot-stage relative mx-auto w-full max-w-[560px]">
              <div className="stage-heading font-code" aria-hidden="true"><span>MORGAN / FIELD NOTES</span><span>01</span></div>
              <div className="stage-moon" aria-hidden="true" />
              <div className="stage-stars" aria-hidden="true"><span>+</span><span>+</span><span>+</span></div>
              <picture>
                <source
                  media="(prefers-reduced-motion: no-preference)"
                  srcSet={`${import.meta.env.BASE_URL}images/brand/Morgan-Moth-Takeoff.gif`}
                />
                <img
                  className="bigfoot-art relative z-10 mx-auto w-full"
                  src={`${import.meta.env.BASE_URL}images/brand/Morgan-Moth-Still.webp`}
                  width="600"
                  height="400"
                  fetchPriority="high"
                  alt="Bigfoot carries the Morgan Company surfboard with a pink moth on its tip."
                />
              </picture>
              <figcaption className="stage-caption relative z-10 font-code">The people behind Archon <span>Morgan</span></figcaption>
            </figure>
          </div>
          <div className="mt-14 grid grid-cols-2 gap-4 border-t border-morgan-line pt-5 md:mt-20 md:grid-cols-4 md:gap-8">
            {[['01', 'Open by default'], ['02', 'Math in the open'], ['03', 'Evidence over claims'], ['04', 'Human-readable status']].map(([n, label]) => <div className="flex items-baseline gap-3" key={n}><span className="font-code text-[12px] text-morgan-yellow">{n}</span><span className="text-[12px] text-morgan-muted md:text-sm">{label}</span></div>)}
          </div>
        </section>

        <section id="approach" className="scroll-mt-8 bg-morgan-blue text-morgan-ink" aria-labelledby="approach-title">
          <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:grid-cols-[.8fr_1.2fr] md:px-12 md:py-24 lg:px-[7.4%]">
            <div>
              <p className="mb-5 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">01 / The project</p>
              <h2 id="approach-title" className="font-editorial text-5xl leading-[1.02] tracking-[-.04em] md:text-6xl">Make the work<br />legible.</h2>
            </div>
            <div className="max-w-[650px] md:pt-10">
              <p className="text-xl leading-[1.6] text-morgan-ink">Research is easier to trust when the path is visible. Archon keeps the model work, its mathematical assumptions, and its limits close together.</p>
              <p className="mt-6 max-w-[560px] leading-7 text-morgan-ink">Anchor is the name for Archon’s mathematical foundation. Its source formula is preserved as supplied; an executable interpretation is not yet complete. We distinguish the record from the proposal, and both from a result.</p>
              <div className="mt-9 flex items-start gap-4 border-l border-morgan-yellow pl-5">
                <span className="font-code text-sm text-morgan-yellow">NOTE</span>
                <p className="max-w-[460px] text-base leading-6 text-morgan-ink">A checked parameter count is not a trained model. A training pilot is not a general-purpose language model.</p>
              </div>
            </div>
          </div>
        </section>

        <ProjectExplainer />

        <section id="research" className="scroll-mt-8 mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]" aria-labelledby="research-title">
          <div className="mb-10 flex flex-col justify-between gap-5 md:mb-14 md:flex-row md:items-end">
            <div><p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">02 / Read the record</p><h2 id="research-title" className="font-editorial text-5xl tracking-[-.045em] md:text-6xl">Start with the source.</h2></div>
            <p className="max-w-[350px] text-base leading-6 text-morgan-muted">Primary project documents, published openly in the repository. No summaries in place of the evidence.</p>
          </div>
          <div className="border-t border-morgan-line">
            {docs.map(({ number, title, detail, href, icon: Icon }) => <a key={number} href={href} target="_blank" rel="noreferrer" className="research-link group grid grid-cols-[34px_1fr_auto] items-center gap-4 border-b border-morgan-line py-5 md:grid-cols-[60px_1fr_1fr_30px] md:gap-5 md:py-6" data-testid={`link-doc-${number}`}>
              <span className="font-code text-[13px] text-morgan-yellow">{number}</span><span className="font-editorial text-[23px] md:text-[27px]">{title}</span><span className="hidden text-base text-morgan-muted md:block">{detail}</span><span className="grid h-10 w-10 place-items-center rounded-full border border-morgan-line"><Icon className="hidden h-4 w-4 md:block" /><ArrowUpRight className="h-4 w-4 md:hidden" /></span>
            </a>)}
          </div>
          <div className="mt-6 flex items-center gap-2 text-sm text-morgan-muted"><Github size={16} /> Every link opens the source on GitHub in a new tab.</div>
        </section>

        <section className="border-y border-morgan-line bg-morgan-panel" aria-labelledby="status-title">
          <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:grid-cols-[.8fr_1.2fr] md:px-12 md:py-20 lg:px-[7.4%]">
            <div><p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">03 / Where things stand</p><h2 id="status-title" className="font-editorial text-5xl tracking-[-.04em]">No borrowed certainty.</h2><p className="mt-5 max-w-sm text-base leading-6 text-morgan-muted">The project is early. Here is the current line between experiment and release.</p></div>
            <div className="divide-y divide-morgan-line border-y border-morgan-line">
              {[
                ['Anchor formula', 'Recorded; execution semantics remain proposed and incomplete.'],
                ['2B architecture', 'Candidate parameter count checked; not approved, initialized, or trained at full scale.'],
                ['Training work', 'Three direct UTF-8 CPU seeds were measured on a synthetic count-extraction test; results remain below the first-pass target.'],
                ['Next representation', 'The BPE pilot remains unchanged; the evidence pilot is a separate experimental checkpoint.'],
                ['First device tests', 'iPhone 14 Plus, then older iPads; offline compatibility and performance are not yet verified.'],
                ['Workspace demo', 'Separate previews expose the public CC0 BPE smoke test and the unpublished evidence pilot; neither is a general-purpose model.'],
              ].map(([label, value]) => <div className="grid gap-2 py-4 sm:grid-cols-[170px_1fr] sm:gap-5" key={label}><span className="text-base font-semibold">{label}</span><span className="text-base leading-6 text-morgan-muted">{value}</span></div>)}
            </div>
          </div>
        </section>

        <section id="use-archon" className="scroll-mt-8 mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]" aria-labelledby="use-title">
          <div className="release-panel overflow-hidden border border-morgan-line bg-morgan-panel">
            <div className="border-b border-morgan-line px-5 py-7 sm:px-8 sm:py-9 md:px-10 md:py-11">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                  <p className="mb-3 inline-flex items-center gap-2 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">
                    <Code2 size={16} /> 04 / Use Archon
                  </p>
                  <h2 id="use-title" className="font-editorial text-4xl tracking-[-.045em] sm:text-5xl">
                    Try Archon’s pilots.
                  </h2>
                  <p className="mt-4 max-w-3xl text-base leading-7 text-morgan-muted">
                    The original public BPE smoke test remains available above. The separate validation-selected evidence checkpoint below is experimental and available only in this unpublished workspace preview.
                  </p>
                </div>
                <a
                  href="#evidence-pilot"
                  onClick={focusEvidencePilot}
                  className="button-primary inline-flex min-h-12 shrink-0 items-center justify-center gap-3 rounded-sm bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-ink"
                  data-testid="link-evidence-pilot-section"
                >
                  Skip to evidence pilot <ArrowDownRight size={16} />
                </a>
              </div>
            </div>
            <PublicDemo />
            <EvidencePilotPreview />
          </div>
        </section>
      </main>

      <footer className="bg-morgan-blue text-morgan-ink">
        <div className="mx-auto max-w-[1440px] px-5 py-10 md:px-12 lg:px-[7.4%]">
          <div className="flex flex-col gap-8 border-b border-morgan-line pb-9 md:flex-row md:items-end md:justify-between">
            <div><Mark /><p className="mt-4 max-w-[390px] text-base leading-6 text-morgan-ink">Open work, explicit limits, and a clearer path from mathematics to model.</p></div>
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-base text-morgan-ink"><a className="footer-link" href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer">README</a><a className="footer-link" href={`${repo}/blob/main/docs/works-cited.md`} target="_blank" rel="noreferrer">Works Cited</a><a className="footer-link" href={`${repo}/blob/main/docs/anchor-mathematics.md`} target="_blank" rel="noreferrer">Anchor math</a><a className="footer-link" href={repo} target="_blank" rel="noreferrer">GitHub <ArrowUpRight className="ml-1 inline" size={16} /></a></div>
          </div>
          <div className="flex flex-col gap-2 pt-5 text-sm text-morgan-muted sm:flex-row sm:items-center sm:justify-between"><span>Archon is an open-source language-model project. Anchor is its mathematical foundation.</span><span className="inline-flex items-center gap-2"><Check size={16} /> Preview prompts are not stored or logged.</span></div>
          <p className="mt-4 max-w-3xl text-sm leading-5 text-morgan-muted">Morgan artwork is owner-provided brand art for the developers behind Archon; it does not imply a legal entity. Project status is stated as documented, not as a performance or capability claim.</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
