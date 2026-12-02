import { ArrowDownRight, ArrowUpRight, BookOpen, Check, Code2, FileText, Github, LoaderCircle, LockKeyhole, Menu, RotateCcw, X } from 'lucide-react';
import { getArchonPublicStatus, type ArchonPublicStatus } from '@workspace/api-client-react';
import { useEffect, useRef, useState } from 'react';
import pilotCorpusUrl from '../../../archon/data/pilot_corpus.txt?url';

const repo = 'https://github.com/brogrizzly/archon-llm';
const pilotCorpusSha256 = '843dec3e3e1b2dbb2a80437c34e4c19afa4ef1f73e5868eb8ec02e70a25632d8';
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

type StatusView = 'loading' | 'unavailable' | 'cancelled' | 'error';

function UseArchonStatus() {
  const [view, setView] = useState<StatusView>('loading');
  const [status, setStatus] = useState<ArchonPublicStatus | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const controllerRef = useRef<AbortController | null>(null);

  const checkStatus = () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setView('loading');
    setErrorMessage('');

    void getArchonPublicStatus({ signal: controller.signal })
      .then((result) => {
        setStatus(result);
        setView('unavailable');
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setErrorMessage('Please try again in a moment.');
        setView('error');
      })
      .finally(() => {
        if (controllerRef.current === controller) controllerRef.current = null;
      });
  };

  useEffect(() => {
    checkStatus();
    return () => controllerRef.current?.abort();
  }, []);

  const cancelStatusCheck = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setView('cancelled');
  };

  return (
    <div className="release-status mt-8 max-w-[570px] border border-morgan-line bg-morgan-page p-5" aria-live="polite" data-testid="panel-inference-status">
      {view === 'loading' && (
        <div className="flex items-center justify-between gap-4" role="status" data-testid="status-release-loading">
          <span className="inline-flex items-center gap-3 text-sm"><LoaderCircle aria-hidden="true" size={17} /> Checking release status…</span>
          <button type="button" className="status-action text-xs underline underline-offset-4" onClick={cancelStatusCheck}>Cancel check</button>
        </div>
      )}
      {view === 'cancelled' && (
        <div className="flex flex-wrap items-center justify-between gap-4" role="status" data-testid="status-release-cancelled">
          <p className="text-sm">Status check canceled. No prompt was sent.</p>
          <button type="button" className="status-action inline-flex items-center gap-2 text-xs underline underline-offset-4" onClick={checkStatus}><RotateCcw size={13} /> Check again</button>
        </div>
      )}
      {view === 'error' && (
        <div className="flex flex-wrap items-start justify-between gap-4" role="alert" data-testid="status-release-error">
          <div><p className="text-sm font-semibold">Release status could not be verified.</p><p className="mt-1 text-xs leading-5 text-morgan-muted">{errorMessage} No prompt was sent.</p></div>
          <button type="button" className="status-action inline-flex items-center gap-2 text-xs underline underline-offset-4" onClick={checkStatus}><RotateCcw size={13} /> Retry</button>
        </div>
      )}
      {view === 'unavailable' && status && (
        <div role="status" data-testid="status-inference-unavailable">
          <div className="flex items-start gap-3">
            <LockKeyhole className="mt-0.5 shrink-0 text-morgan-cyan" size={17} />
            <div>
              <p className="text-sm font-semibold">Public inference is unavailable</p>
              <p className="mt-1 text-xs leading-5 text-morgan-muted">This release candidate has not been approved for public use. This page does not accept, transmit, or store prompts.</p>
            </div>
          </div>
          <dl className="mt-5 grid gap-3 border-t border-morgan-line pt-4 text-xs sm:grid-cols-[150px_1fr]">
            <dt className="font-semibold">Release candidate</dt><dd>{status.releaseVersion} · {status.codename} · {status.releaseStatus}</dd>
            <dt className="font-semibold">First target</dt><dd>{status.firstTarget}</dd>
            <dt className="font-semibold">Model direction</dt><dd>{status.modelDirection}</dd>
            <dt className="font-semibold">Selected release checkpoint</dt><dd>{status.checkpoint ?? 'None approved or selected for 0.1.0-alpha.1'}</dd>
            <dt className="font-semibold">Experimental checkpoint</dt><dd className="break-all">{status.experimentalCheckpoint.version} · not approved · SHA-256 {status.experimentalCheckpoint.sha256}</dd>
            <dt className="font-semibold">Text format</dt><dd>{status.textFormat.codecId} · used by the experimental pilot only</dd>
          </dl>
          <div className="mt-4 border-t border-morgan-line pt-4">
            <p className="text-xs font-semibold">Release gates still open</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-morgan-muted">
              {status.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
            </ul>
          </div>
          <button type="button" className="status-action mt-4 inline-flex items-center gap-2 text-xs underline underline-offset-4" onClick={checkStatus}><RotateCcw size={13} /> Refresh status</button>
        </div>
      )}
    </div>
  );
}

function PilotCorpusAccess() {
  return (
    <section className="mt-6 max-w-[570px] border border-morgan-line bg-morgan-panel p-5" aria-labelledby="pilot-corpus-title" data-testid="panel-pilot-corpus">
      <div className="flex items-start gap-3">
        <BookOpen className="mt-0.5 shrink-0 text-morgan-cyan" size={17} aria-hidden="true" />
        <div>
          <p className="font-code text-[11px] uppercase tracking-[.16em] text-morgan-yellow">Open training material</p>
          <h3 id="pilot-corpus-title" className="mt-2 font-editorial text-3xl">Browse the pilot corpus.</h3>
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-morgan-muted">
        These 63 original passages are released under CC0 1.0. This tiny synthetic fixture supports pipeline experiments, not broad language training. Browsing or downloading it does not send prompts or run model inference.
      </p>
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3">
        <a href={pilotCorpusUrl} target="_blank" rel="noreferrer" className="status-action inline-flex items-center gap-2 border-b border-morgan-cyan pb-1 text-sm font-medium" data-testid="link-browse-pilot-corpus">
          Browse as text <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <a href={pilotCorpusUrl} download="archon-pilot-corpus.txt" className="status-action inline-flex items-center gap-2 border-b border-morgan-cyan pb-1 text-sm font-medium" data-testid="link-download-pilot-corpus">
          Download .txt <ArrowDownRight size={14} aria-hidden="true" />
        </a>
      </div>
      <p className="mt-5 break-all border-t border-morgan-line pt-4 font-code text-[10px] leading-5 text-morgan-muted">
        SHA-256: {pilotCorpusSha256}
      </p>
    </section>
  );
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMenu = () => setMenuOpen(false);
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
          <a className="nav-link" href="#research">Research</a>
          <a className="nav-link" href="#use-archon">Use Archon</a>
          <a className="button-primary inline-flex items-center gap-2 rounded-sm bg-morgan-yellow px-5 py-3 text-sm font-medium text-morgan-ink transition-colors focus-visible:outline-offset-4" href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer" data-testid="link-readme-nav">Read the project <ArrowUpRight size={15} /></a>
        </nav>
        <button type="button" ref={menuButtonRef} aria-controls="mobile-navigation" className="grid h-12 w-12 place-items-center rounded-full border border-morgan-line md:hidden" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)} data-testid="button-menu">{menuOpen ? <X size={19} /> : <Menu size={19} />}</button>
        {menuOpen && <nav id="mobile-navigation" aria-label="Mobile navigation" className="absolute left-4 right-4 top-[76px] flex flex-col gap-1 rounded-xl border border-morgan-line bg-morgan-panel p-3 shadow-xl md:hidden">
          {[['Approach', '#approach'], ['Research', '#research'], ['Use Archon', '#use-archon'], ['Project README', `${repo}/blob/main/README.md`]].map(([label, href]) => <a key={label} className="rounded-lg px-4 py-3 text-sm hover:bg-morgan-blue" href={href} onClick={closeMenu}>{label}</a>)}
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
                <a href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer" className="button-primary inline-flex items-center gap-3 rounded-sm bg-morgan-yellow px-6 py-4 text-sm font-semibold text-morgan-ink transition-colors" data-testid="link-project-readme">Explore the project <ArrowUpRight size={16} /></a>
                <a href="#research" className="button-secondary inline-flex items-center gap-3 rounded-sm border border-morgan-line px-6 py-4 text-sm font-semibold transition-colors hover:bg-morgan-blue" data-testid="link-research">Browse the research <ArrowDownRight size={16} /></a>
              </div>
            </div>
            <figure className="bigfoot-stage relative mx-auto w-full max-w-[560px]">
              <div className="stage-heading font-code" aria-hidden="true"><span>MORGAN / FIELD NOTES</span><span>01</span></div>
              <div className="stage-moon" aria-hidden="true" />
              <div className="stage-stars" aria-hidden="true"><span>+</span><span>+</span><span>+</span></div>
              <picture>
                <source media="(prefers-reduced-motion: no-preference)" srcSet={`${import.meta.env.BASE_URL}images/brand/Morgan-Moth-Takeoff.gif`} />
                <img className="bigfoot-art relative z-10 mx-auto w-full" src={`${import.meta.env.BASE_URL}images/brand/Morgan-Moth-Still.webp`} width="600" height="400" fetchPriority="high" alt="Bigfoot carries the Morgan Company surfboard with a pink moth on its tip." />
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
                <span className="font-code text-xs text-morgan-yellow">NOTE</span>
                <p className="max-w-[460px] text-sm leading-6 text-morgan-ink">A checked parameter count is not a trained model. A training pilot is not a general-purpose language model.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="research" className="scroll-mt-8 mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]" aria-labelledby="research-title">
          <div className="mb-10 flex flex-col justify-between gap-5 md:mb-14 md:flex-row md:items-end">
            <div><p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">02 / Read the record</p><h2 id="research-title" className="font-editorial text-5xl tracking-[-.045em] md:text-6xl">Start with the source.</h2></div>
            <p className="max-w-[350px] text-sm leading-6 text-morgan-muted">Primary project documents, published openly in the repository. No summaries in place of the evidence.</p>
          </div>
          <div className="border-t border-morgan-line">
            {docs.map(({ number, title, detail, href, icon: Icon }) => <a key={number} href={href} target="_blank" rel="noreferrer" className="research-link group grid grid-cols-[34px_1fr_auto] items-center gap-4 border-b border-morgan-line py-5 transition-colors hover:bg-morgan-blue md:grid-cols-[60px_1fr_1fr_30px] md:gap-5 md:py-6" data-testid={`link-doc-${number}`}>
              <span className="font-code text-[13px] text-morgan-yellow">{number}</span><span className="font-editorial text-[23px] md:text-[27px]">{title}</span><span className="hidden text-sm text-morgan-muted md:block">{detail}</span><span className="grid h-9 w-9 place-items-center rounded-full border border-morgan-line transition-colors"><Icon className="hidden h-4 w-4 md:block" /><ArrowUpRight className="h-4 w-4 md:hidden" /></span>
            </a>)}
          </div>
          <div className="mt-6 flex items-center gap-2 text-xs text-morgan-muted"><Github size={14} /> Every link opens the source on GitHub in a new tab.</div>
        </section>

        <section className="border-y border-morgan-line bg-morgan-panel" aria-labelledby="status-title">
          <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:grid-cols-[.8fr_1.2fr] md:px-12 md:py-20 lg:px-[7.4%]">
            <div><p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">03 / Where things stand</p><h2 id="status-title" className="font-editorial text-5xl tracking-[-.04em]">No borrowed certainty.</h2><p className="mt-5 max-w-sm text-sm leading-6 text-morgan-muted">The project is early. Here is the current line between experiment and release.</p></div>
            <div className="divide-y divide-morgan-line border-y border-morgan-line">
              {[
                ['Anchor formula', 'Recorded; execution semantics remain proposed and incomplete.'],
                ['2B architecture', 'Candidate parameter count checked; not approved, initialized, or trained at full scale.'],
                ['Training work', 'A small CPU pilot exists for pipeline reproducibility—not language capability.'],
                ['Release candidate', 'Archon 0.1.0-alpha.1 “Halloween” is planned; no release checkpoint is selected or approved.'],
                ['Public inference', 'Not approved. No public inference endpoint accepts prompts.'],
              ].map(([label, value]) => <div className="grid gap-2 py-4 sm:grid-cols-[170px_1fr] sm:gap-5" key={label}><span className="text-sm font-semibold">{label}</span><span className="text-sm leading-6 text-morgan-muted">{value}</span></div>)}
            </div>
          </div>
        </section>

        <section id="use-archon" className="scroll-mt-8 mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]" aria-labelledby="use-title">
          <div className="release-panel overflow-hidden border border-morgan-line bg-morgan-panel">
            <div className="grid md:grid-cols-[1fr_360px]">
              <div className="px-6 py-9 md:px-12 md:py-14">
                <p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">04 / Use Archon</p>
                <h2 id="use-title" className="font-editorial text-5xl tracking-[-.045em] md:text-6xl">Not quite ready<br />to answer.</h2>
                <p className="mt-6 max-w-[570px] text-[16px] leading-7 text-morgan-muted">Archon 0.1.0-alpha.1 “Halloween” is a planned release candidate, not an approved public model. The intended direction is a direct UTF-8 byte language model for iPhone 14 Plus; no release checkpoint is ready.</p>
                <UseArchonStatus />
                <PilotCorpusAccess />
              </div>
              <div className="release-aside relative flex min-h-[240px] flex-col justify-between overflow-hidden bg-morgan-blue p-6 text-morgan-ink md:min-h-full md:p-8">
                <div aria-hidden="true" className="absolute -right-20 -top-16 h-64 w-64 rounded-full border border-morgan-cyan/30"><div className="absolute inset-7 rounded-full border border-dashed border-morgan-cyan/30" /></div>
                <div className="relative"><Code2 size={22} /><p className="mt-12 font-code text-[12px] uppercase tracking-[.16em] text-morgan-ink">Current release state</p><p className="mt-2 font-editorial text-3xl">Not approved</p></div>
                <a className="relative mt-9 inline-flex w-fit items-center gap-2 border-b border-morgan-cyan pb-1 text-sm font-medium hover:border-white" href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer" data-testid="link-status-readme">Read project status <ArrowUpRight size={14} /></a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-morgan-blue text-morgan-ink">
        <div className="mx-auto max-w-[1440px] px-5 py-10 md:px-12 lg:px-[7.4%]">
          <div className="flex flex-col gap-8 border-b border-morgan-line pb-9 md:flex-row md:items-end md:justify-between">
            <div><Mark /><p className="mt-4 max-w-[390px] text-sm leading-6 text-morgan-ink">Open work, explicit limits, and a clearer path from mathematics to model.</p></div>
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-morgan-ink"><a className="hover:text-white" href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer">README</a><a className="hover:text-white" href={`${repo}/blob/main/docs/works-cited.md`} target="_blank" rel="noreferrer">Works Cited</a><a className="hover:text-white" href={`${repo}/blob/main/docs/anchor-mathematics.md`} target="_blank" rel="noreferrer">Anchor math</a><a className="hover:text-white" href={repo} target="_blank" rel="noreferrer">GitHub <ArrowUpRight className="ml-1 inline" size={13} /></a></div>
          </div>
          <div className="flex flex-col gap-2 pt-5 text-[13px] text-morgan-muted sm:flex-row sm:items-center sm:justify-between"><span>Archon is an open-source language-model project. Anchor is its mathematical foundation.</span><span className="inline-flex items-center gap-2"><Check size={13} /> No prompt collection. No inference service.</span></div>
          <p className="mt-4 max-w-3xl text-[12px] leading-5 text-morgan-muted">Morgan artwork is owner-provided brand art for the developers behind Archon; it does not imply a legal entity. Project status is stated as documented, not as a performance or capability claim.</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
