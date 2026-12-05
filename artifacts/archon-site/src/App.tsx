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
import runwayBigfootDecal from '@/assets/brand/runway-msc-bigfoot-decal-144.webp';

const repo = 'https://github.com/brogrizzly/archon-llm';
const mathReferenceUrl = `${import.meta.env.BASE_URL}math/`;
const docs = [
  { number: '01', title: 'Project overview', detail: 'What the project is building', href: `${repo}/blob/main/README.md`, icon: BookOpen },
  { number: '02', title: 'System positioning', detail: 'Component roles, design goals, and current limits', href: `${repo}/blob/main/docs/archon-positioning-2026-12-05.md`, icon: FileText },
  { number: '03', title: 'Archon Works Cited', detail: 'Selected works and original sources · MLA 9', href: `${repo}/blob/main/docs/works-cited.md`, icon: BookOpen },
  { number: '04', title: 'Anchor formula notes', detail: 'The original formula; some terms remain unresolved', href: `${repo}/blob/main/docs/anchor-mathematics.md`, icon: FileText },
  { number: '05', title: 'Project documents', detail: 'Plans, experiments, and model notes', href: `${repo}/tree/main/docs`, icon: FileText },
  { number: '06', title: 'G4LO formula review', detail: 'One issue-specific formula within a wider environment', href: `${repo}/blob/main/docs/4lo-math-scan.md`, icon: FileText },
  { number: '07', title: '2B candidate parameter count', detail: 'An exact count for a proposed, untrained architecture', href: `${repo}/blob/main/docs/archon-2b-parameter-ledger.md`, icon: FileText },
];

function DocumentLinks({ items }: { items: typeof docs }) {
  return (
    <>
      {items.map(({ number, title, detail, href, icon: Icon }) => (
        <a
          key={number}
          href={href}
          target="_blank"
          rel="noreferrer"
          className="research-link group grid grid-cols-[34px_1fr_auto] items-center gap-4 border-b border-morgan-line py-5 md:grid-cols-[60px_1fr_1fr_30px] md:gap-5 md:py-6"
          data-testid={`link-doc-${number}`}
        >
          <span className="font-code text-[13px] text-morgan-yellow">{number}</span>
          <span className="font-editorial text-[23px] md:text-[27px]">{title}</span>
          <span className="hidden text-base text-morgan-muted md:block">{detail}</span>
          <span className="grid h-10 w-10 place-items-center rounded-full border border-morgan-line">
            <Icon className="hidden h-4 w-4 md:block" />
            <ArrowUpRight className="h-4 w-4 md:hidden" />
          </span>
        </a>
      ))}
    </>
  );
}

const homeCopy: Record<SiteLanguage, {
  skip: string;
  mainNavigation: string;
  bigfootAlt: string;
  start: string;
  research: string;
  badge: string;
  title: string;
  intro: string;
  goal: string;
  goalText: string;
  guide: string;
  tryDemo: string;
  offline: string;
  launchMenu: string;
  launchExercise: string;
  benchmark: string;
  mathReference: string;
  principles: string[];
  mobileCount: string;
  bibliographyScope: string;
}> = {
  'en-US': {
    skip: 'Skip to content', mainNavigation: 'Main navigation',
    bigfootAlt: 'Bigfoot carries the Morgan Company surfboard with a pink moth on its tip.',
    start: 'Beginner guide', research: 'Sources & project files',
    badge: 'Independent experiment · iPhone-first question',
    title: 'Agentic software|you can inspect.',
    intro: 'What changes when AI has to fit one phone’s memory, heat, and battery? Archon is local-first, human-governed software designed to process information, reason, and propose actions within deterministic rules. Its language model is one component, not the whole system. This preview shows small prototypes—not a complete agent.',
    goal: 'Battery is truth',
    goalText: 'The aim is to use less energy for each small piece of text Archon generates. We have not measured this on an iPhone.',
    guide: 'Read the beginner guide', tryDemo: 'Try the text generator',
    offline: 'Open the offline model bench / beach',
    launchMenu: 'Launch menu',
    launchExercise: 'G4LO 3–4–5 math exercise',
    benchmark: 'Benchmark Lab',
    mathReference: 'Math guide & test evidence',
    principles: ['Independent experiment', 'iPhone-first question', 'People decide', 'Show the limits'],
    mobileCount: 'Count-reading test',
    bibliographyScope: 'The 4LO repository is private, so Archon cites selected original sources in its own Works Cited. G4LO is the broader foundational architecture; the formula exercise here covers one issue-specific part, not the whole environment.',
  },
  'en-GB': {
    skip: 'Skip to content', mainNavigation: 'Main navigation',
    bigfootAlt: 'Bigfoot carries the Morgan Company surfboard with a pink moth on its tip.',
    start: 'Beginner guide', research: 'Sources & project files',
    badge: 'Independent experiment · iPhone-first question',
    title: 'Agentic software|you can inspect.',
    intro: 'What changes when AI has to fit one phone’s memory, heat, and battery? Archon is local-first, human-governed software designed to process information, reason, and propose actions within deterministic rules. Its language model is one component, not the whole system. This preview shows small prototypes—not a complete agent.',
    goal: 'Battery is truth',
    goalText: 'The aim is to use less energy for each small piece of text Archon generates. We have not measured this on an iPhone.',
    guide: 'Read the beginner guide', tryDemo: 'Try the text generator',
    offline: 'Open the offline model bench / beach',
    launchMenu: 'Launch menu',
    launchExercise: 'G4LO 3–4–5 maths exercise',
    benchmark: 'Benchmark Lab',
    mathReference: 'Maths guide & test evidence',
    principles: ['Independent experiment', 'iPhone-first question', 'People decide', 'Show the limits'],
    mobileCount: 'Count-reading test',
    bibliographyScope: 'The 4LO repository is private, so Archon cites selected original sources in its own Works Cited. G4LO is the broader foundational architecture; the formula exercise here covers one issue-specific part, not the whole environment.',
  },
  es: {
    skip: 'Saltar al contenido', mainNavigation: 'Navegación principal',
    bigfootAlt: 'Bigfoot lleva la tabla de surf de Morgan Company con una polilla rosa en la punta.',
    start: 'Guía para principiantes', research: 'Fuentes y archivos del proyecto',
    badge: 'Experimento independiente · pregunta centrada en iPhone',
    title: 'Software agéntico|que puedes revisar.',
    intro: '¿Qué cambia cuando la IA debe caber en la memoria, el calor y la batería de un teléfono? Archon es software local, gobernado por personas, diseñado para procesar información, razonar y proponer acciones bajo reglas deterministas. Su modelo de lenguaje es solo un componente. Esta vista muestra prototipos pequeños, no un agente completo.',
    goal: 'La batería dice la verdad',
    goalText: 'La meta es usar menos energía por cada pequeño fragmento de texto que genera Archon. Aún no hemos medido esto en un iPhone.',
    guide: 'Leer la guía para principiantes', tryDemo: 'Probar el generador de texto',
    offline: 'Abrir el banco / playa sin conexión',
    launchMenu: 'Menú de inicio',
    launchExercise: 'Ejercicio matemático G4LO 3–4–5',
    benchmark: 'Laboratorio de pruebas',
    mathReference: 'Guía de matemáticas y pruebas',
    principles: ['Experimento independiente', 'Pregunta centrada en iPhone', 'Las personas deciden', 'Mostrar los límites'],
    mobileCount: 'Prueba de lectura de cantidades',
    bibliographyScope: 'El repositorio de 4LO es privado. Archon cita una selección de fuentes originales. G4LO es la arquitectura fundacional más amplia; el ejercicio de fórmula aquí cubre solo una parte de un problema, no todo ese entorno.',
  },
  fr: {
    skip: 'Aller au contenu', mainNavigation: 'Navigation principale',
    bigfootAlt: 'Bigfoot porte la planche de surf de Morgan Company avec un papillon rose à son extrémité.',
    start: 'Guide pour débuter', research: 'Sources et fichiers du projet',
    badge: 'Expérience indépendante · approche iPhone d’abord',
    title: 'Un logiciel agentique|que vous pouvez examiner.',
    intro: 'Que change-t-il quand l’IA doit tenir dans la mémoire, la chaleur et la batterie d’un seul téléphone ? Archon est un logiciel local, gouverné par l’humain, conçu pour traiter l’information, raisonner et proposer des actions selon des règles déterministes. Son modèle de langage n’est qu’un composant. Cet aperçu montre de petits prototypes, pas un agent complet.',
    goal: 'La batterie dit la vérité',
    goalText: 'Le but est de consommer moins d’énergie pour chaque petit morceau de texte généré par Archon. Nous ne l’avons pas encore mesuré sur iPhone.',
    guide: 'Lire le guide pour débuter', tryDemo: 'Essayer le générateur de texte',
    offline: 'Ouvrir le banc / la plage hors ligne',
    launchMenu: 'Menu de lancement',
    launchExercise: 'Exercice de maths G4LO 3–4–5',
    benchmark: 'Laboratoire de test',
    mathReference: 'Guide de maths et résultats de tests',
    principles: ['Expérience indépendante', 'Question iPhone d’abord', 'Les personnes décident', 'Montrer les limites'],
    mobileCount: 'Test de lecture d’une quantité',
    bibliographyScope: 'Le dépôt 4LO est privé. Archon cite une sélection de sources originales. G4LO est l’architecture fondatrice plus vaste ; l’exercice de formule présenté ici ne couvre qu’une partie liée à un problème.',
  },
  ja: {
    skip: '本文へ移動', mainNavigation: 'メインナビゲーション',
    bigfootAlt: 'Bigfoot が先端にピンクの蛾がいる Morgan Company のサーフボードを運んでいます。',
    start: '初心者向けガイド', research: '出典とプロジェクト資料',
    badge: '独立した実験 · iPhoneを起点に考える',
    title: '検証できる|エージェント型ソフトウェア。',
    intro: 'AIを1台のスマートフォンのメモリ、発熱、バッテリーの範囲で動かすと何が変わるでしょうか。Archonは、人が管理するローカル優先のソフトウェアとして、情報を処理し、推論し、決定論的な規則のもとで行動を提案するよう設計されています。言語モデルはその一部です。このプレビューは小さな試作品を示すもので、完成したエージェントではありません。',
    goal: 'バッテリーが現実を示す',
    goalText: '目標は、Archon が生成する文章の小さな単位ごとに使うエネルギーを減らすことです。iPhone での測定はまだ行っていません。',
    guide: '初心者向けガイドを読む', tryDemo: '文章生成を試す',
    offline: 'オフライン実験を開く',
    launchMenu: '起動メニュー',
    launchExercise: 'G4LO 3・4・5 数学演習',
    benchmark: 'ベンチマーク',
    mathReference: '数学ガイドとテスト結果',
    principles: ['独立した実験', 'iPhoneから考える', '人が決める', '限界も示す'],
    mobileCount: '数の読み取りテスト',
    bibliographyScope: '4LO のリポジトリは非公開です。Archon は選んだ原典を引用しています。G4LO はより広い基礎アーキテクチャで、この数式演習はそのうち一つの課題に関する部分だけを扱います。',
  },
  ko: {
    skip: '본문으로 건너뛰기', mainNavigation: '주요 탐색',
    bigfootAlt: 'Bigfoot이 끝에 분홍색 나방이 있는 Morgan Company 서핑보드를 들고 있습니다.',
    start: '초보자 안내', research: '출처 및 프로젝트 파일',
    badge: '독립 실험 · 아이폰부터 살펴보기',
    title: '직접 살펴볼 수 있는|에이전트 소프트웨어.',
    intro: 'AI가 한 대의 휴대전화 메모리, 발열, 배터리 안에서 작동해야 한다면 무엇이 달라질까요? Archon은 정보를 처리하고 추론하며 결정론적 규칙 안에서 행동을 제안하도록 설계된, 사람이 통제하는 로컬 우선 소프트웨어입니다. 언어 모델은 그 일부일 뿐입니다. 이 미리보기는 작은 실험이며 완성된 에이전트가 아닙니다.',
    goal: '배터리가 현실을 보여줍니다',
    goalText: '목표는 Archon이 생성하는 작은 텍스트 단위마다 에너지를 덜 쓰는 것입니다. 아직 아이폰에서 측정하지 않았습니다.',
    guide: '초보자 안내 읽기', tryDemo: '텍스트 생성기 체험하기',
    offline: '오프라인 실험 열기',
    launchMenu: '실행 메뉴',
    launchExercise: 'G4LO 3·4·5 수학 연습',
    benchmark: '벤치마크 실험실',
    mathReference: '수학 안내 및 테스트 결과',
    principles: ['독립 실험', '아이폰부터 살펴보기', '사람이 결정합니다', '한계도 보여줍니다'],
    mobileCount: '개수 읽기 테스트',
    bibliographyScope: '4LO 저장소는 비공개입니다. Archon은 일부 원문 자료를 인용합니다. G4LO는 더 넓은 기반 아키텍처이며, 여기의 수식 연습은 그중 한 문제와 관련된 일부만 다룹니다.',
  },
  uk: {
    skip: 'Перейти до вмісту', mainNavigation: 'Головна навігація',
    bigfootAlt: 'Бігфут несе дошку для серфінгу Morgan Company із рожевим метеликом на кінці.',
    start: 'Пояснення для початківців', research: 'Джерела й файли проєкту',
    badge: 'Незалежний експеримент · спершу питання iPhone',
    title: 'Агентне програмне забезпечення,|яке можна дослідити.',
    intro: 'Що зміниться, якщо ШІ має вміститися в пам’ять, теплові межі та батарею одного телефона? Archon — локальне програмне забезпечення під контролем людини, спроєктоване для обробки інформації, міркування й пропонування дій у межах детермінованих правил. Мовна модель — лише один компонент. Цей перегляд показує невеликі прототипи, а не завершеного агента.',
    goal: 'Батарея показує правду',
    goalText: 'Мета — витрачати менше енергії на кожен невеликий фрагмент тексту, який генерує Archon. На iPhone це ще не вимірювали.',
    guide: 'Прочитати пояснення для початківців', tryDemo: 'Спробувати генератор тексту',
    offline: 'Відкрити офлайн-лабораторію',
    launchMenu: 'Меню запуску',
    launchExercise: 'Математична вправа G4LO 3–4–5',
    benchmark: 'Лабораторія тестування',
    mathReference: 'Математичний довідник і результати тестів',
    principles: ['Незалежний експеримент', 'Спершу питання iPhone', 'Вирішує людина', 'Показуємо межі'],
    mobileCount: 'Тест на читання кількості',
    bibliographyScope: 'Репозиторій 4LO є приватним, тому Archon цитує вибрані оригінальні джерела. G4LO — ширша фундаментальна архітектура, а наведена тут формульна вправа охоплює лише частину, пов’язану з однією проблемою.',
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
      <img
        src={`${import.meta.env.BASE_URL}images/brand/morgan-company-logo.webp`}
        alt="Morgan Company"
        width="120"
        height="80"
        className="ml-2 h-[68px] w-[102px] shrink-0 object-contain sm:h-20 sm:w-[120px]"
        data-testid="logo-morgan-company"
      />
    </a>
  );
}

function AppContent() {
  const { language } = useAccessibilityPreferences();
  const text = homeCopy[language];
  const pwaCopy = getPwaInstallCopy(language);
  const offlineShellReadiness = useOfflineShellReadiness();
  const [launchMenuOpen, setLaunchMenuOpen] = useState(false);
  const launchButtonRef = useRef<HTMLButtonElement>(null);
  const launchMenuRef = useRef<HTMLDivElement>(null);
  const focusEvidencePilot = () => {
    requestAnimationFrame(() => {
      const target = document.getElementById('evidence-pilot');
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    });
  };
  const focusTextDemo = () => {
    requestAnimationFrame(() => {
      const target = document.getElementById('public-demo');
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
  const focusBenchmarkLab = () => {
    requestAnimationFrame(() => {
      const target = document.getElementById('benchmark-lab');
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
        (targetId === 'public-demo' || targetId === 'evidence-pilot' || targetId === 'offline-model-lab' || targetId === 'g4lo-math' || targetId === 'iphone-install-guide' || targetId === 'benchmark-lab') &&
        target instanceof HTMLElement
      ) {
        target.focus({ preventScroll: true });
      }
    });
  }, []);
  useEffect(() => {
    if (!launchMenuOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLaunchMenuOpen(false);
        launchButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [launchMenuOpen]);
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
      <header className="site-header relative z-20 mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-3 py-3 sm:px-5 sm:py-5 md:px-12 lg:px-[7.4%]">
        <Mark />
        <div className="header-mascot-track" aria-hidden="true" data-testid="header-mascot-track">
          <img
            className="header-mascot"
            src={runwayBigfootDecal}
            alt=""
            draggable={false}
            data-testid="header-mascot"
          />
        </div>
        <div className="order-2 ml-auto flex shrink-0 items-center gap-2">
          <AccessibilitySettings />
        <div ref={launchMenuRef} className="relative shrink-0">
          <button
            type="button"
            ref={launchButtonRef}
            aria-controls="launch-menu-panel"
            aria-expanded={launchMenuOpen}
            className="inline-flex min-h-12 items-center gap-2 whitespace-nowrap rounded-sm border border-morgan-line px-3 text-sm font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
            onClick={() => setLaunchMenuOpen((open) => !open)}
            data-testid="button-launch-menu"
          >
            <span>{text.launchMenu}</span>
            {launchMenuOpen ? (
              <X size={17} aria-hidden="true" />
            ) : (
              <Menu size={17} aria-hidden="true" />
            )}
          </button>
          {launchMenuOpen && (
            <nav
              id="launch-menu-panel"
              aria-label={text.mainNavigation}
              className="absolute right-0 top-[calc(100%+8px)] z-30 max-h-[min(70vh,36rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-sm border border-morgan-line bg-morgan-panel p-2 shadow-xl"
              data-testid="launch-menu-panel"
            >
              {[
                { id: "start", label: text.start, href: "#plain-language" },
                { id: "text-demo", label: text.tryDemo, href: "#public-demo" },
                { id: "count", label: text.mobileCount, href: "#evidence-pilot" },
                { id: "research", label: text.research, href: "#research" },
                { id: "math-reference", label: text.mathReference, href: mathReferenceUrl },
                { id: "exercise", label: text.launchExercise, href: "#g4lo-math" },
                { id: "offline", label: text.offline, href: "#offline-model-lab" },
                { id: "benchmark", label: text.benchmark, href: "#benchmark-lab" },
              ].map(({ id, label, href }) => (
                <a
                  key={id}
                  href={href}
                  className="flex min-h-12 items-center rounded-sm px-4 py-3 text-sm font-semibold text-morgan-ink hover:bg-morgan-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                  onClick={() => {
                    setLaunchMenuOpen(false);
                    if (href === "#public-demo") focusTextDemo();
                    if (href === "#evidence-pilot") focusEvidencePilot();
                    if (href === "#offline-model-lab") focusOfflineLab();
                    if (href === "#g4lo-math") focusG4loMath();
                    if (href === "#benchmark-lab") focusBenchmarkLab();
                  }}
                  data-testid={id === "exercise" ? "link-launch-exercise" : `link-launch-${id}`}
                >
                  {label}
                </a>
              ))}
            </nav>
          )}
        </div>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <section className="hero-section relative mx-auto max-w-[1440px] px-5 pb-12 pt-9 md:px-12 md:pb-16 md:pt-14 lg:px-[7.4%]" aria-labelledby="hero-title">
          <div className="relative">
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
                <a href="#public-demo" onClick={focusTextDemo} className="button-secondary inline-flex items-center gap-3 rounded-sm border border-morgan-line px-6 py-4 text-sm font-semibold" data-testid="link-text-model-demo">{text.tryDemo} <ArrowDownRight size={16} /></a>
              </div>
            </div>
          </div>
          <div className="mt-14 grid grid-cols-2 gap-4 border-t border-morgan-line pt-5 md:mt-20 md:grid-cols-4 md:gap-8">
            {text.principles.map((label, index) => <div className="flex items-baseline gap-3" key={index}><span className="font-code text-[12px] text-morgan-yellow">0{index + 1}</span><span className="text-[12px] text-morgan-muted md:text-sm">{label}</span></div>)}
          </div>
        </section>

        <ProjectExplainer />

        <div lang="en">
        <section id="approach" className="scroll-mt-8 bg-morgan-blue text-morgan-ink" aria-labelledby="approach-title">
          <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:grid-cols-[.8fr_1.2fr] md:px-12 md:py-24 lg:px-[7.4%]">
            <div>
              <p className="mb-5 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">A rule that stays human</p>
              <h2 id="approach-title" className="font-editorial text-5xl leading-[1.02] tracking-[-.04em] md:text-6xl">People stay in charge.</h2>
            </div>
            <div className="max-w-[650px] md:pt-10">
              <p className="text-xl leading-[1.6] text-morgan-ink">Archon is agentic software built around the principle that artificial intelligence should be inspectable, resource-aware, mathematically constrained, and accountable to the human operating it. The model can suggest words, but it cannot make a decision for you.</p>
              <p className="mt-5 text-lg leading-[1.6] text-morgan-ink">In the count test, compare its guess with the expected answer. In the geometry exercise, inspect the calculation separately from the model’s output.</p>
              <p className="mt-6 max-w-[560px] leading-7 text-morgan-ink">These are small experiments, not advice. They show what matched, what missed, and what is still unknown.</p>
              <nav className="mt-8 flex flex-wrap gap-3" aria-label="Continue exploring Archon">
                <a href={mathReferenceUrl} className="inline-flex min-h-12 items-center gap-2 rounded-sm border border-morgan-line px-4 py-3 text-sm font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow" data-testid="link-story-math">Open the math guide <ArrowUpRight size={16} /></a>
                <a href="#research" className="inline-flex min-h-12 items-center gap-2 rounded-sm border border-morgan-line px-4 py-3 text-sm font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow" data-testid="link-story-docs">Read the README and sources <ArrowDownRight size={16} /></a>
              </nav>
            </div>
          </div>
        </section>

        <section id="use-archon" className="scroll-mt-8 mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]" aria-labelledby="use-title">
          <div className="release-panel overflow-hidden border border-morgan-line bg-morgan-panel">
            <div className="border-b border-morgan-line px-5 py-7 sm:px-8 sm:py-9 md:px-10 md:py-11">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                  <p className="mb-3 inline-flex items-center gap-2 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">
                     <Code2 size={16} /> The live text demo
                  </p>
                  <h2 id="use-title" className="font-editorial text-4xl tracking-[-.045em] sm:text-5xl">
                     Two tests, two different jobs.
                  </h2>
                  <p className="mt-4 max-w-3xl text-base leading-7 text-morgan-muted">
                     First, try the public text generator below. Farther down, a separate count test compares a note with an expected answer. Neither is a general-purpose assistant.
                  </p>
                  <details className="mt-6 max-w-3xl border-y border-morgan-line py-3" data-testid="conversation-starter">
                    <summary id="conversation-starter-title" className="flex min-h-12 cursor-pointer items-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                      A conversation starter · not a product pitch
                    </summary>
                    <blockquote className="border-l-4 border-morgan-yellow bg-morgan-blue px-4 py-4 text-base leading-7 text-morgan-ink sm:px-5">
                      “I’m building Archon to make on-device AI inspectable. This small demo puts the model’s answer beside an expected result or a separate calculation. Would seeing where they agree—and where they don’t—help your team debug anything?”
                    </blockquote>
                    <p className="mt-2 text-sm leading-6 text-morgan-muted">The goal is to learn what would help, not to sell a product.</p>
                  </details>
                </div>
              </div>
            </div>
            <PublicDemo />
            <EvidencePilotPreview />
          </div>
        </section>

        <section id="research" className="scroll-mt-8 mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]" aria-labelledby="research-title">
          <div className="mb-10 flex flex-col justify-between gap-5 md:mb-14 md:flex-row md:items-end">
            <div><p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">Read the source</p><h2 id="research-title" className="font-editorial text-5xl tracking-[-.045em] md:text-6xl">Read the project and check its sources.</h2></div>
            <div className="max-w-[400px] text-base leading-6 text-morgan-muted">
              <p>Read the README for the project overview. The G4LO exercise tests one bounded calculation within a wider framework; the Anchor formula notes cover a separate equation whose terms remain unresolved.</p>
              <details className="mt-4 border-y border-morgan-line py-2" data-testid="source-context-details">
                <summary className="flex min-h-12 cursor-pointer items-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                  Where the source list came from
                </summary>
                <p className="pb-3 text-sm leading-6 text-morgan-muted">{text.bibliographyScope}</p>
              </details>
              <p className="mt-4"><a className="footer-link font-semibold text-morgan-yellow" href={mathReferenceUrl} data-testid="link-math-reference">{text.mathReference}</a></p>
            </div>
          </div>
          <div className="border-t border-morgan-line">
            <DocumentLinks items={docs.slice(0, 4)} />
          </div>
          <details className="mt-5 border-y border-morgan-line py-3" data-testid="technical-reference-links">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
              Technical deep dives
            </summary>
            <div className="border-t border-morgan-line">
              <DocumentLinks items={docs.slice(4)} />
            </div>
          </details>
          <div className="mt-6 flex items-center gap-2 text-sm text-morgan-muted"><Github size={16} /> These links open GitHub in a new tab.</div>
        </section>

        <OfflinePilotExperience
          offlineShellStatus={pwaCopy.appStates[offlineShellReadiness]}
        />

        </div>

        <G4loQuantizedExercise offlineShellReadiness={offlineShellReadiness} />

      </main>

      <footer lang="en" className="bg-morgan-blue text-morgan-ink">
        <div className="mx-auto max-w-[1440px] px-5 py-10 md:px-12 lg:px-[7.4%]">
          <div className="flex flex-col gap-8 border-b border-morgan-line pb-9 md:flex-row md:items-end md:justify-between">
            <div><Mark /><p className="mt-4 max-w-[390px] text-base leading-6 text-morgan-ink">Open work, explicit limits, and a clearer path from mathematics to model.</p></div>
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-base text-morgan-ink"><a className="footer-link" href={mathReferenceUrl}>Math guide and test evidence</a><a className="footer-link" href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer">README</a><a className="footer-link" href={`${repo}/blob/main/docs/archon-positioning-2026-12-05.md`} target="_blank" rel="noreferrer">System positioning</a><a className="footer-link" href={`${repo}/blob/main/docs/works-cited.md`} target="_blank" rel="noreferrer">Works Cited</a><a className="footer-link" href={`${repo}/blob/main/docs/anchor-mathematics.md`} target="_blank" rel="noreferrer">Anchor formula notes</a><a className="footer-link" href={repo} target="_blank" rel="noreferrer">GitHub <ArrowUpRight className="ml-1 inline" size={16} /></a></div>
          </div>
          <div className="flex flex-col gap-2 pt-5 text-sm text-morgan-muted sm:flex-row sm:items-center sm:justify-between"><span>Archon is agentic software in development; its language model is one component.</span><span className="inline-flex items-center gap-2"><Check size={16} /> Preview prompts are not stored or logged.</span></div>
          <p className="mt-4 max-w-3xl text-sm leading-5 text-morgan-muted">Morgan artwork is owner-provided brand art for the developers behind Archon; it does not imply a legal entity. Project status is stated as documented, not as a performance or capability claim.</p>
        </div>
      </footer>

      <section
        id="morgan-field-notes"
        className="border-y border-morgan-line bg-morgan-panel"
        aria-labelledby="morgan-field-notes-title"
      >
        <div className="mx-auto grid max-w-[1440px] items-center gap-8 px-5 py-12 md:grid-cols-[.7fr_1.3fr] md:px-12 md:py-16 lg:px-[7.4%]">
          <div>
            <p className="font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">Morgan / Field notes</p>
            <h2 id="morgan-field-notes-title" className="mt-3 font-editorial text-4xl leading-tight tracking-[-.04em]">The people behind Archon.</h2>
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
                loading="lazy"
                alt={text.bigfootAlt}
              />
            </picture>
            <figcaption className="stage-caption relative z-10 font-code">The people behind Archon <span>Morgan</span></figcaption>
          </figure>
        </div>
      </section>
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
