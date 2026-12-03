import { ArrowDownRight, ArrowUpRight, BookOpen, Check, Code2, FileText, Github, Menu, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityProvider,
  AccessibilitySettings,
  useAccessibilityPreferences,
  type SiteLanguage,
} from '@/components/accessibility-settings';
import { PublicDemo } from '@/components/public-demo';
import { EvidencePilotPreview } from '@/components/evidence-pilot-preview';
import { G4loQuantizedExercise } from '@/components/g4lo-quantized-exercise';
import { OfflinePilotExperience } from '@/components/offline-pilot-experience';
import { getPwaInstallCopy } from '@/components/pwa-install-copy';
import { ProjectExplainer } from '@/components/project-explainer';
import { useOfflineShellReadiness } from '@/hooks/use-offline-shell-readiness';

const repo = 'https://github.com/brogrizzly/archon-llm';
const docs = [
  { number: '01', title: 'Project overview', detail: 'What the project is building', href: `${repo}/blob/main/README.md`, icon: BookOpen },
  { number: '02', title: 'Anchor math', detail: 'The original formula and open questions', href: `${repo}/blob/main/docs/anchor-mathematics.md`, icon: FileText },
  { number: '03', title: 'Project documents', detail: 'Plans, experiments, and model notes', href: `${repo}/tree/main/docs`, icon: FileText },
  { number: '04', title: '4LO math review', detail: 'A read-only review of related math', href: `${repo}/blob/main/docs/4lo-math-scan.md`, icon: FileText },
  { number: '05', title: 'Sources and credit', detail: 'Works Cited in MLA 9 style', href: `${repo}/blob/main/docs/works-cited.md`, icon: BookOpen },
];

const homeCopy: Record<SiteLanguage, {
  skip: string;
  mainNavigation: string;
  mobileNavigation: string;
  menuOpen: string;
  menuClose: string;
  bigfootAlt: string;
  start: string;
  how: string;
  research: string;
  demos: string;
  g4lo: string;
  readProject: string;
  badge: string;
  title: string;
  intro: string;
  goal: string;
  goalText: string;
  guide: string;
  tryDemo: string;
  offline: string;
  g4loCta: string;
  launchMenu: string;
  launchExercise: string;
  principles: string[];
  mobileCount: string;
  mobileProject: string;
}> = {
  'en-US': {
    skip: 'Skip to content', mainNavigation: 'Main navigation', mobileNavigation: 'Mobile navigation',
    menuOpen: 'Open navigation menu', menuClose: 'Close navigation menu',
    bigfootAlt: 'Bigfoot carries the Morgan Company surfboard with a pink moth on its tip.',
    start: 'Start here', how: 'How it works', research: 'Read the research', demos: 'Try the demos',
    g4lo: 'G4LO math', readProject: 'Read the project',
    badge: 'Open-source project · early experiments',
    title: 'A language model|you can inspect.',
    intro: 'Archon is an early project exploring how to build a language model. Anchor is its math foundation. We share the experiments and their limits so you can see what works—and what does not.',
    goal: 'Core design goal',
    goalText: 'Use less measured energy for every token Archon generates. We’ll measure it on each device; battery life is not yet proven.',
    guide: 'Start with the simple guide', tryDemo: 'Try a model demo',
    offline: 'Open the offline model bench / beach',
    g4loCta: 'Open the G4LO math exercise',
    launchMenu: 'Launch menu',
    launchExercise: 'Archon + G4LO exercise',
    principles: ['Open by default', 'Math in the open', 'Evidence over claims', 'Human-readable status'],
    mobileCount: 'Count-reading experiment', mobileProject: 'Project overview',
  },
  'en-GB': {
    skip: 'Skip to content', mainNavigation: 'Main navigation', mobileNavigation: 'Mobile navigation',
    menuOpen: 'Open navigation menu', menuClose: 'Close navigation menu',
    bigfootAlt: 'Bigfoot carries the Morgan Company surfboard with a pink moth on its tip.',
    start: 'Start here', how: 'How it works', research: 'Read the research', demos: 'Try the demos',
    g4lo: 'G4LO maths', readProject: 'Read the project',
    badge: 'Open-source project · early experiments',
    title: 'A language model|you can inspect.',
    intro: 'Archon is an early project exploring how to build a language model. Anchor is its maths foundation. We share the experiments and their limits so you can see what works—and what does not.',
    goal: 'Core design goal',
    goalText: 'Use less measured energy for every token Archon generates. We’ll measure it on each device; battery life is not yet proven.',
    guide: 'Start with the simple guide', tryDemo: 'Try a model demo',
    offline: 'Open the offline model bench / beach',
    g4loCta: 'Open the G4LO maths exercise',
    launchMenu: 'Launch menu',
    launchExercise: 'Archon + G4LO exercise',
    principles: ['Open by default', 'Maths in the open', 'Evidence over claims', 'Human-readable status'],
    mobileCount: 'Count-reading experiment', mobileProject: 'Project overview',
  },
  es: {
    skip: 'Saltar al contenido', mainNavigation: 'Navegación principal', mobileNavigation: 'Navegación móvil',
    menuOpen: 'Abrir menú de navegación', menuClose: 'Cerrar menú de navegación',
    bigfootAlt: 'Bigfoot lleva la tabla de surf de Morgan Company con una polilla rosa en la punta.',
    start: 'Empieza aquí', how: 'Cómo funciona', research: 'Leer la investigación', demos: 'Probar las demos',
    g4lo: 'Matemáticas G4LO', readProject: 'Leer el proyecto',
    badge: 'Proyecto de código abierto · experimentos iniciales',
    title: 'Un modelo de lenguaje|que puedes revisar.',
    intro: 'Archon es un proyecto inicial que explora cómo crear un modelo de lenguaje. Anchor es su fundamento matemático. Compartimos los experimentos y sus límites para mostrar qué funciona y qué no.',
    goal: 'Objetivo principal de diseño',
    goalText: 'Reducir la energía medida por cada token que genera Archon. La mediremos en cada dispositivo; aún no se ha demostrado la duración de la batería.',
    guide: 'Guía sencilla', tryDemo: 'Probar una demo',
    offline: 'Abrir el banco / playa sin conexión',
    g4loCta: 'Abrir ejercicio de matemáticas G4LO',
    launchMenu: 'Menú de inicio',
    launchExercise: 'Ejercicio Archon + G4LO',
    principles: ['Abierto por defecto', 'Matemáticas visibles', 'Evidencia antes que afirmaciones', 'Estado comprensible'],
    mobileCount: 'Experimento de conteo', mobileProject: 'Resumen del proyecto',
  },
  fr: {
    skip: 'Aller au contenu', mainNavigation: 'Navigation principale', mobileNavigation: 'Navigation mobile',
    menuOpen: 'Ouvrir le menu de navigation', menuClose: 'Fermer le menu de navigation',
    bigfootAlt: 'Bigfoot porte la planche de surf de Morgan Company avec un papillon rose à son extrémité.',
    start: 'Commencer ici', how: 'Fonctionnement', research: 'Lire la recherche', demos: 'Essayer les démos',
    g4lo: 'Maths G4LO', readProject: 'Lire le projet',
    badge: 'Projet open source · premières expériences',
    title: 'Un modèle de langage|que vous pouvez examiner.',
    intro: 'Archon est un projet préliminaire qui explore la création d’un modèle de langage. Anchor en est le fondement mathématique. Nous partageons les expériences et leurs limites pour montrer ce qui fonctionne ou non.',
    goal: 'Objectif de conception principal',
    goalText: 'Réduire l’énergie mesurée pour chaque jeton généré par Archon. Nous la mesurerons sur chaque appareil ; l’autonomie n’est pas encore démontrée.',
    guide: 'Lire le guide simple', tryDemo: 'Essayer une démo',
    offline: 'Ouvrir le banc / la plage hors ligne',
    g4loCta: 'Ouvrir l’exercice de maths G4LO',
    launchMenu: 'Menu de lancement',
    launchExercise: 'Exercice Archon + G4LO',
    principles: ['Ouvert par défaut', 'Maths accessibles', 'Des preuves, pas des promesses', 'État compréhensible'],
    mobileCount: 'Expérience de comptage', mobileProject: 'Présentation du projet',
  },
  ja: {
    skip: '本文へ移動', mainNavigation: 'メインナビゲーション', mobileNavigation: 'モバイルナビゲーション',
    menuOpen: 'ナビゲーションメニューを開く', menuClose: 'ナビゲーションメニューを閉じる',
    bigfootAlt: 'Bigfoot が先端にピンクの蛾がいる Morgan Company のサーフボードを運んでいます。',
    start: 'はじめに', how: '仕組み', research: '研究を読む', demos: 'デモを試す',
    g4lo: 'G4LO 数学', readProject: 'プロジェクトを読む',
    badge: 'オープンソース · 初期実験',
    title: '確認できる|言語モデル。',
    intro: 'Archon は言語モデルの作り方を探る初期プロジェクトです。Anchor はその数学的基盤です。実験と限界を公開し、何が機能し何が機能しないかを示します。',
    goal: '設計の主な目標',
    goalText: 'Archon が生成するトークンごとの実測エネルギーを減らします。各端末で測定する予定ですが、電池の持続時間はまだ実証されていません。',
    guide: 'やさしいガイドを読む', tryDemo: 'モデルのデモを試す',
    offline: 'オフライン実験を開く',
    g4loCta: 'G4LO 数学演習を開く',
    launchMenu: '起動メニュー',
    launchExercise: 'Archon + G4LO 演習',
    principles: ['基本は公開', '数学を公開', '主張より証拠', '状態をわかりやすく'],
    mobileCount: '数え上げ実験', mobileProject: 'プロジェクト概要',
  },
  ko: {
    skip: '본문으로 건너뛰기', mainNavigation: '주요 탐색', mobileNavigation: '모바일 탐색',
    menuOpen: '탐색 메뉴 열기', menuClose: '탐색 메뉴 닫기',
    bigfootAlt: 'Bigfoot이 끝에 분홍색 나방이 있는 Morgan Company 서핑보드를 들고 있습니다.',
    start: '여기서 시작', how: '작동 방식', research: '연구 읽기', demos: '데모 사용하기',
    g4lo: 'G4LO 수학', readProject: '프로젝트 읽기',
    badge: '오픈소스 프로젝트 · 초기 실험',
    title: '직접 살펴볼 수 있는|언어 모델.',
    intro: 'Archon은 언어 모델을 만드는 방법을 탐구하는 초기 프로젝트입니다. Anchor는 그 수학적 기반입니다. 무엇이 되고 무엇이 안 되는지 알 수 있도록 실험과 한계를 공개합니다.',
    goal: '핵심 설계 목표',
    goalText: 'Archon이 생성하는 토큰당 측정 에너지를 줄입니다. 기기별로 측정할 예정이며 배터리 지속 시간은 아직 입증되지 않았습니다.',
    guide: '쉬운 안내부터 보기', tryDemo: '모델 데모 사용하기',
    offline: '오프라인 실험 열기',
    g4loCta: 'G4LO 수학 연습 열기',
    launchMenu: '실행 메뉴',
    launchExercise: 'Archon + G4LO 연습',
    principles: ['기본은 공개', '수학 공개', '주장보다 근거', '이해하기 쉬운 상태'],
    mobileCount: '개수 읽기 실험', mobileProject: '프로젝트 개요',
  },
  uk: {
    skip: 'Перейти до вмісту', mainNavigation: 'Головна навігація', mobileNavigation: 'Мобільна навігація',
    menuOpen: 'Відкрити меню навігації', menuClose: 'Закрити меню навігації',
    bigfootAlt: 'Бігфут несе дошку для серфінгу Morgan Company із рожевим метеликом на кінці.',
    start: 'Почніть тут', how: 'Як це працює', research: 'Читати дослідження', demos: 'Спробувати демо',
    g4lo: 'Математика G4LO', readProject: 'Читати проєкт',
    badge: 'Відкритий проєкт · перші експерименти',
    title: 'Мовна модель,|яку можна дослідити.',
    intro: 'Archon — ранній проєкт, що досліджує створення мовної моделі. Anchor — її математична основа. Ми показуємо експерименти та їхні обмеження, щоб було видно, що працює, а що ні.',
    goal: 'Головна мета проєктування',
    goalText: 'Зменшувати виміряну енергію на кожен токен, який генерує Archon. Ми вимірюватимемо її на кожному пристрої; час роботи від батареї ще не підтверджено.',
    guide: 'Почати з простого пояснення', tryDemo: 'Спробувати демо моделі',
    offline: 'Відкрити офлайн-лабораторію',
    g4loCta: 'Відкрити математичну вправу G4LO',
    launchMenu: 'Меню запуску',
    launchExercise: 'Вправа Archon + G4LO',
    principles: ['Відкритість за замовчуванням', 'Відкрита математика', 'Докази замість гучних заяв', 'Зрозумілий стан'],
    mobileCount: 'Експеримент із підрахунком', mobileProject: 'Огляд проєкту',
  },
};

function Mark() {
  const { language } = useAccessibilityPreferences();
  const homeLabel = language === 'es'
    ? 'Inicio de Archon'
    : language === 'fr'
      ? 'Accueil Archon'
      : language === 'ja'
        ? 'Archon ホーム'
        : language === 'ko'
          ? 'Archon 홈'
          : language === 'uk'
            ? 'Головна Archon'
            : 'Archon home';
  return (
    <a href="#top" className="brand-mark inline-flex items-center gap-3" aria-label={homeLabel} data-testid="link-archon-home">
      <span className="brand-monogram grid h-10 w-10 place-items-center font-code text-[15px]">A</span>
      <span className="text-[17px] font-semibold tracking-[-.04em]">archon<span className="text-morgan-yellow">.</span></span>
    </a>
  );
}

function AppContent() {
  const { language } = useAccessibilityPreferences();
  const text = homeCopy[language];
  const pwaCopy = getPwaInstallCopy(language);
  const offlineShellReadiness = useOfflineShellReadiness();
  const [menuOpen, setMenuOpen] = useState(false);
  const [launchMenuOpen, setLaunchMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const launchButtonRef = useRef<HTMLButtonElement>(null);
  const launchMenuRef = useRef<HTMLDivElement>(null);
  const closeMenu = () => setMenuOpen(false);
  const focusEvidencePilot = () => {
    requestAnimationFrame(() => {
      const target = document.getElementById('evidence-pilot');
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
  };
  const focusOfflineLab = () => {
    requestAnimationFrame(() => {
      const target = document.getElementById('offline-model-lab');
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
  };
  const focusG4loMath = () => {
    requestAnimationFrame(() => {
      const target = document.getElementById('g4lo-math');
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
      if (
        (targetId === 'evidence-pilot' || targetId === 'offline-model-lab' || targetId === 'g4lo-math' || targetId === 'iphone-install-guide') &&
        target instanceof HTMLElement
      ) {
        target.focus({ preventScroll: true });
      }
    });
  }, []);
  useEffect(() => {
    if (!menuOpen && !launchMenuOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (launchMenuOpen) {
          setLaunchMenuOpen(false);
          launchButtonRef.current?.focus();
        } else {
          setMenuOpen(false);
          menuButtonRef.current?.focus();
        }
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [menuOpen, launchMenuOpen]);
  useEffect(() => {
    if (!launchMenuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !launchMenuRef.current?.contains(event.target)
      ) {
        setLaunchMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [launchMenuOpen]);
  return (
    <div id="top" className="archon-site min-h-[100dvh] bg-morgan-page text-morgan-ink">
      <a href="#main" className="sr-only z-50 rounded bg-morgan-blue px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">{text.skip}</a>
      <header className="site-header relative z-20 mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-3 py-3 sm:px-5 sm:py-5 md:px-12 lg:px-[7.4%] 2xl:flex-nowrap">
        <Mark />
        <div className="order-2 ml-auto flex shrink-0 items-center gap-2 2xl:order-3">
          <AccessibilitySettings />
          <button type="button" ref={menuButtonRef} aria-controls="mobile-navigation" className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-morgan-line 2xl:hidden" aria-label={menuOpen ? text.menuClose : text.menuOpen} aria-expanded={menuOpen} onClick={() => { setLaunchMenuOpen(false); setMenuOpen(!menuOpen); }} data-testid="button-menu">{menuOpen ? <X size={19} /> : <Menu size={19} />}</button>
        </div>
        <div className="order-3 flex w-full items-center justify-between gap-5 2xl:order-2 2xl:ml-auto 2xl:w-auto">
          <div ref={launchMenuRef} className="relative shrink-0">
            <button
              type="button"
              ref={launchButtonRef}
              aria-controls="launch-menu-panel"
              aria-expanded={launchMenuOpen}
              className="inline-flex min-h-12 items-center gap-2 whitespace-nowrap rounded-sm border border-morgan-line px-3 text-sm font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
              onClick={() => {
                setMenuOpen(false);
                setLaunchMenuOpen((open) => !open);
              }}
              data-testid="button-launch-menu"
            >
              <span>{text.launchMenu}</span>
              <ArrowDownRight size={15} aria-hidden="true" />
            </button>
            {launchMenuOpen && (
              <nav
                id="launch-menu-panel"
                aria-label={text.launchMenu}
                className="absolute left-0 top-[calc(100%+8px)] z-30 w-[min(20rem,calc(100vw-2rem))] rounded-sm border border-morgan-line bg-morgan-panel p-2 shadow-xl"
              >
                <a
                  href="#g4lo-math"
                  className="flex min-h-12 items-center rounded-sm px-4 py-3 text-sm font-semibold text-morgan-ink hover:bg-morgan-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                  onClick={() => {
                    setLaunchMenuOpen(false);
                    focusG4loMath();
                  }}
                  data-testid="link-launch-exercise"
                >
                  {text.launchExercise}
                </a>
              </nav>
            )}
          </div>
          <nav aria-label={text.mainNavigation} className="hidden items-center gap-4 2xl:flex">
            <a className="nav-link" href="#plain-language">{text.start}</a>
            <a className="nav-link" href="#approach">{text.how}</a>
            <a className="nav-link" href="#research">{text.research}</a>
            <a className="nav-link" href="#use-archon">{text.demos}</a>
            <a className="nav-link" href="#g4lo-math" onClick={focusG4loMath}>{text.g4lo}</a>
            <a className="nav-link" href="#offline-model-lab" onClick={focusOfflineLab} data-testid="link-offline-lab-nav">{text.offline}</a>
            <a className="button-primary inline-flex items-center gap-2 rounded-sm bg-morgan-yellow px-5 py-3 text-sm font-medium text-morgan-ink transition-colors focus-visible:outline-offset-4" href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer" data-testid="link-readme-nav">{text.readProject} <ArrowUpRight size={15} /></a>
          </nav>
        </div>
        {menuOpen && <nav id="mobile-navigation" aria-label={text.mobileNavigation} className="absolute left-4 right-4 top-full mt-2 flex flex-col gap-1 rounded-xl border border-morgan-line bg-morgan-panel p-3 shadow-xl 2xl:hidden">
          {[
            { id: 'start', label: text.start, href: '#plain-language' },
            { id: 'how', label: text.how, href: '#approach' },
            { id: 'research', label: text.research, href: '#research' },
            { id: 'demos', label: text.demos, href: '#use-archon' },
            { id: 'g4lo', label: text.g4lo, href: '#g4lo-math' },
            { id: 'count', label: text.mobileCount, href: '#evidence-pilot' },
            { id: 'offline', label: text.offline, href: '#offline-model-lab' },
            { id: 'project', label: text.mobileProject, href: `${repo}/blob/main/README.md` },
          ].map(({ id, label, href }) => <a key={id} className="rounded-lg px-4 py-3 text-sm hover:bg-morgan-blue" href={href} onClick={() => { closeMenu(); if (href === '#evidence-pilot') focusEvidencePilot(); if (href === '#offline-model-lab') focusOfflineLab(); if (href === '#g4lo-math') focusG4loMath(); }} data-testid={`link-mobile-${id}`}>{label}</a>)}
        </nav>}
      </header>

      <main id="main" tabIndex={-1}>
        <section className="hero-section relative mx-auto max-w-[1440px] px-5 pb-16 pt-9 md:px-12 md:pb-24 md:pt-14 lg:px-[7.4%]" aria-labelledby="hero-title">
          <div className="relative grid items-center gap-12 md:grid-cols-[1.1fr_.9fr] md:gap-8">
            <div className="max-w-[720px]">
              <p className="mb-6 inline-flex items-center gap-2 font-code text-[12px] uppercase tracking-[.2em] text-morgan-cyan"><span className="h-2 w-2 rounded-full bg-morgan-yellow" /> {text.badge}</p>
              <h1 id="hero-title" className="hero-title font-editorial text-[clamp(3.5rem,7.6vw,7rem)] leading-[.91] tracking-[-.055em]">{text.title.split('|')[0]}<br /><em className="font-normal text-morgan-cyan">{text.title.split('|')[1]}</em></h1>
              <p className="mt-7 max-w-[490px] text-[17px] leading-[1.75] text-morgan-muted md:text-[19px]">{text.intro}</p>
              <div className="mt-6 max-w-[490px] border-l-2 border-morgan-yellow pl-4" data-testid="energy-per-token-goal">
                <p className="font-code text-[11px] uppercase tracking-[.18em] text-morgan-yellow">{text.goal}</p>
                <p className="mt-2 text-sm leading-6 text-morgan-muted">{text.goalText}</p>
              </div>
              <div className="mt-9 flex flex-wrap gap-3">
                <a href="#plain-language" className="button-primary inline-flex items-center gap-3 rounded-sm bg-morgan-yellow px-6 py-4 text-sm font-semibold text-morgan-ink" data-testid="link-beginner-guide">{text.guide} <ArrowDownRight size={16} /></a>
                <a href="#use-archon" className="button-secondary inline-flex items-center gap-3 rounded-sm border border-morgan-line px-6 py-4 text-sm font-semibold" data-testid="link-try-demos">{text.tryDemo} <ArrowDownRight size={16} /></a>
                <a href="#offline-model-lab" onClick={focusOfflineLab} className="button-secondary inline-flex items-center gap-3 rounded-sm border border-morgan-line px-6 py-4 text-sm font-semibold text-morgan-cyan" data-testid="link-offline-lab-top">{text.offline} <ArrowDownRight size={16} /></a>
                <a href="#g4lo-math" onClick={focusG4loMath} className="button-secondary inline-flex items-center gap-3 rounded-sm border border-morgan-line px-6 py-4 text-sm font-semibold text-morgan-cyan" data-testid="link-g4lo-math-top">{text.g4loCta} <ArrowDownRight size={16} /></a>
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
                  alt={text.bigfootAlt}
                />
              </picture>
              <figcaption className="stage-caption relative z-10 font-code">The people behind Archon <span>Morgan</span></figcaption>
            </figure>
          </div>
          <div className="mt-14 grid grid-cols-2 gap-4 border-t border-morgan-line pt-5 md:mt-20 md:grid-cols-4 md:gap-8">
            {text.principles.map((label, index) => <div className="flex items-baseline gap-3" key={index}><span className="font-code text-[12px] text-morgan-yellow">0{index + 1}</span><span className="text-[12px] text-morgan-muted md:text-sm">{label}</span></div>)}
          </div>
        </section>

        <G4loQuantizedExercise offlineShellReadiness={offlineShellReadiness} />

        <div lang="en">
        <OfflinePilotExperience
          offlineShellStatus={pwaCopy.appStates[offlineShellReadiness]}
        />

        <ProjectExplainer />

        <section id="approach" className="scroll-mt-8 bg-morgan-blue text-morgan-ink" aria-labelledby="approach-title">
          <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:grid-cols-[.8fr_1.2fr] md:px-12 md:py-24 lg:px-[7.4%]">
            <div>
              <p className="mb-5 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">01 / How it works</p>
              <h2 id="approach-title" className="font-editorial text-5xl leading-[1.02] tracking-[-.04em] md:text-6xl">The model<br />and its math.</h2>
            </div>
            <div className="max-w-[650px] md:pt-10">
              <p className="text-xl leading-[1.6] text-morgan-ink">Archon is the language-model project. Anchor is the separate math foundation that may guide it.</p>
              <p className="mt-6 max-w-[560px] leading-7 text-morgan-ink">Anchor’s original formula is recorded, but some terms still need clear definitions before it can run as software. We keep the written formula, proposed meanings, and measured results separate.</p>
              <div className="mt-9 flex items-start gap-4 border-l border-morgan-yellow pl-5">
                <span className="font-code text-sm text-morgan-yellow">NOTE</span>
                <p className="max-w-[460px] text-base leading-6 text-morgan-ink">A design on paper is not a trained model. These small experiments are not a general-purpose assistant.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="research" className="scroll-mt-8 mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]" aria-labelledby="research-title">
          <div className="mb-10 flex flex-col justify-between gap-5 md:mb-14 md:flex-row md:items-end">
            <div><p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">02 / Read more</p><h2 id="research-title" className="font-editorial text-5xl tracking-[-.045em] md:text-6xl">Project documents.</h2></div>
            <p className="max-w-[350px] text-base leading-6 text-morgan-muted">Open the original notes, math, and experiment records on GitHub.</p>
          </div>
          <div className="border-t border-morgan-line">
            {docs.map(({ number, title, detail, href, icon: Icon }) => <a key={number} href={href} target="_blank" rel="noreferrer" className="research-link group grid grid-cols-[34px_1fr_auto] items-center gap-4 border-b border-morgan-line py-5 md:grid-cols-[60px_1fr_1fr_30px] md:gap-5 md:py-6" data-testid={`link-doc-${number}`}>
              <span className="font-code text-[13px] text-morgan-yellow">{number}</span><span className="font-editorial text-[23px] md:text-[27px]">{title}</span><span className="hidden text-base text-morgan-muted md:block">{detail}</span><span className="grid h-10 w-10 place-items-center rounded-full border border-morgan-line"><Icon className="hidden h-4 w-4 md:block" /><ArrowUpRight className="h-4 w-4 md:hidden" /></span>
            </a>)}
          </div>
          <div className="mt-6 flex items-center gap-2 text-sm text-morgan-muted"><Github size={16} /> These links open GitHub in a new tab.</div>
        </section>

        <section className="border-y border-morgan-line bg-morgan-panel" aria-labelledby="status-title">
          <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:grid-cols-[.8fr_1.2fr] md:px-12 md:py-20 lg:px-[7.4%]">
            <div><p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">03 / Current status</p><h2 id="status-title" className="font-editorial text-5xl tracking-[-.04em]">What exists today.</h2><p className="mt-5 max-w-sm text-base leading-6 text-morgan-muted">A quick summary of what is built, what is still an experiment, and what has not been tested.</p></div>
            <div className="divide-y divide-morgan-line border-y border-morgan-line">
              {[
                ['Anchor math', 'The original formula is documented. Some terms still need definitions before it can run as software.'],
                ['Full-size model', 'Not built. The proposed larger design is still a plan.'],
                ['Small experiments', 'Three runs tested short count questions. The selected run got both answers right in 5 of 10 question pairs.'],
                ['Website demos', 'Text generation and the count-reading experiment are joined by a local F32-versus-8-bit BPE comparison. These small pilots are not general assistants.'],
                ['Offline use', 'Model files can be saved separately for a later installed-app test. This preview still needs the internet; physical iPhone behavior, battery, heat, and energy per token have not been measured.'],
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
                    <Code2 size={16} /> 04 / Try the demos
                  </p>
                  <h2 id="use-title" className="font-editorial text-4xl tracking-[-.045em] sm:text-5xl">
                    Try two small model demos.
                  </h2>
                  <p className="mt-4 max-w-3xl text-base leading-7 text-morgan-muted">
                    The first demo continues text. The second tries to find one count in a note. Both are small experiments—not general-purpose assistants—and this preview needs the internet.
                  </p>
                </div>
                <a
                  href="#evidence-pilot"
                  onClick={focusEvidencePilot}
                  className="button-primary inline-flex min-h-12 shrink-0 items-center justify-center gap-3 rounded-sm bg-morgan-yellow px-5 py-3 text-sm font-semibold text-morgan-ink"
                  data-testid="link-evidence-pilot-section"
                >
                  Go to the count-reading demo <ArrowDownRight size={16} />
                </a>
              </div>
            </div>
            <PublicDemo />
            <EvidencePilotPreview />
          </div>
        </section>

        </div>
      </main>

      <footer lang="en" className="bg-morgan-blue text-morgan-ink">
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

function App() {
  return (
    <AccessibilityProvider>
      <AppContent />
    </AccessibilityProvider>
  );
}

export default App;
