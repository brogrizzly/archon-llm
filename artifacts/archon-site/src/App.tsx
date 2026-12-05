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
  { number: '02', title: 'Archon Works Cited', detail: 'Selected works and original sources · MLA 9', href: `${repo}/blob/main/docs/works-cited.md`, icon: BookOpen },
  { number: '03', title: 'Anchor math', detail: 'The original formula and open questions', href: `${repo}/blob/main/docs/anchor-mathematics.md`, icon: FileText },
  { number: '04', title: 'Project documents', detail: 'Plans, experiments, and model notes', href: `${repo}/tree/main/docs`, icon: FileText },
  { number: '05', title: 'G4LO formula review', detail: 'One issue-specific formula, not the whole 4LO project', href: `${repo}/blob/main/docs/4lo-math-scan.md`, icon: FileText },
  { number: '06', title: '2B candidate parameter count', detail: 'An exact count for a proposed, untrained architecture', href: `${repo}/blob/main/docs/archon-2b-parameter-ledger.md`, icon: FileText },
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
  benchmark: string;
  mathReference: string;
  principles: string[];
  mobileCount: string;
  mobileProject: string;
  bibliographyScope: string;
}> = {
  'en-US': {
    skip: 'Skip to content', mainNavigation: 'Main navigation',
    bigfootAlt: 'Bigfoot carries the Morgan Company surfboard with a pink moth on its tip.',
    start: 'Start here', how: 'How it works', research: 'Read the research', demos: 'Try the demos',
    g4lo: 'G4LO math', readProject: 'Read the project',
    badge: 'Independent experiment · iPhone-first question',
    title: 'A language model|you can inspect.',
    intro: 'What changes when AI has to fit one phone’s memory, heat, and battery instead of leaning on a data center? I’m exploring that question independently with Archon. These are small experiments you can inspect—not a finished assistant.',
    goal: 'Battery is truth',
    goalText: 'The aim is to use less energy for each small piece of text Archon generates. We have not measured this on an iPhone.',
    guide: 'Start with the simple guide', tryDemo: 'Try a model demo',
    offline: 'Open the offline model bench / beach',
    g4loCta: 'Open the G4LO math exercise',
    launchMenu: 'Launch menu',
    launchExercise: 'Archon + G4LO exercise',
    benchmark: 'Benchmark Lab',
    mathReference: 'Math and evidence reference',
    principles: ['Independent experiment', 'iPhone-first question', 'People decide', 'Show the limits'],
    mobileCount: 'Count-reading experiment', mobileProject: 'Project overview',
    bibliographyScope: 'The 4LO repository is private, so Archon cites selected original sources in its own Works Cited. G4LO here means the formula math for one specific problem—not the whole 4LO project.',
  },
  'en-GB': {
    skip: 'Skip to content', mainNavigation: 'Main navigation',
    bigfootAlt: 'Bigfoot carries the Morgan Company surfboard with a pink moth on its tip.',
    start: 'Start here', how: 'How it works', research: 'Read the research', demos: 'Try the demos',
    g4lo: 'G4LO maths', readProject: 'Read the project',
    badge: 'Independent experiment · iPhone-first question',
    title: 'A language model|you can inspect.',
    intro: 'What changes when AI has to fit one phone’s memory, heat, and battery instead of leaning on a data centre? I’m exploring that question independently with Archon. These are small experiments you can inspect—not a finished assistant.',
    goal: 'Battery is truth',
    goalText: 'The aim is to use less energy for each small piece of text Archon generates. We have not measured this on an iPhone.',
    guide: 'Start with the simple guide', tryDemo: 'Try a model demo',
    offline: 'Open the offline model bench / beach',
    g4loCta: 'Open the G4LO maths exercise',
    launchMenu: 'Launch menu',
    launchExercise: 'Archon + G4LO exercise',
    benchmark: 'Benchmark Lab',
    mathReference: 'Maths and evidence reference',
    principles: ['Independent experiment', 'iPhone-first question', 'People decide', 'Show the limits'],
    mobileCount: 'Count-reading experiment', mobileProject: 'Project overview',
    bibliographyScope: 'The 4LO repository is private, so Archon cites selected original sources in its own Works Cited. G4LO here means the formula maths for one specific problem—not the whole 4LO project.',
  },
  es: {
    skip: 'Saltar al contenido', mainNavigation: 'Navegación principal',
    bigfootAlt: 'Bigfoot lleva la tabla de surf de Morgan Company con una polilla rosa en la punta.',
    start: 'Empieza aquí', how: 'Cómo funciona', research: 'Leer la investigación', demos: 'Probar las demos',
    g4lo: 'Matemáticas G4LO', readProject: 'Leer el proyecto',
    badge: 'Experimento independiente · pregunta centrada en iPhone',
    title: 'Un modelo de lenguaje|que puedes revisar.',
    intro: '¿Qué cambia cuando la IA debe ajustarse a la memoria, el calor y la batería de un solo teléfono, en vez de depender de un centro de datos? Exploro esa pregunta de forma independiente con Archon. Son experimentos pequeños que puedes revisar, no un asistente terminado.',
    goal: 'La batería dice la verdad',
    goalText: 'La meta es usar menos energía por cada pequeño fragmento de texto que genera Archon. Aún no hemos medido esto en un iPhone.',
    guide: 'Guía sencilla', tryDemo: 'Probar una demo',
    offline: 'Abrir el banco / playa sin conexión',
    g4loCta: 'Abrir ejercicio de matemáticas G4LO',
    launchMenu: 'Menú de inicio',
    launchExercise: 'Ejercicio Archon + G4LO',
    benchmark: 'Laboratorio de pruebas',
    mathReference: 'Guía de matemáticas y evidencias',
    principles: ['Experimento independiente', 'Pregunta centrada en iPhone', 'Las personas deciden', 'Mostrar los límites'],
    mobileCount: 'Experimento de conteo', mobileProject: 'Resumen del proyecto',
    bibliographyScope: 'El repositorio de 4LO es privado. Las obras citadas de Archon incluyen una selección de esa bibliografía y enlaces a las publicaciones originales. Aquí, G4LO es la fórmula matemática de un solo problema, no todo el proyecto 4LO.',
  },
  fr: {
    skip: 'Aller au contenu', mainNavigation: 'Navigation principale',
    bigfootAlt: 'Bigfoot porte la planche de surf de Morgan Company avec un papillon rose à son extrémité.',
    start: 'Commencer ici', how: 'Fonctionnement', research: 'Lire la recherche', demos: 'Essayer les démos',
    g4lo: 'Maths G4LO', readProject: 'Lire le projet',
    badge: 'Expérience indépendante · approche iPhone d’abord',
    title: 'Un modèle de langage|que vous pouvez examiner.',
    intro: 'Que change-t-il quand l’IA doit tenir dans la mémoire, la chaleur et la batterie d’un seul téléphone, plutôt que de s’appuyer sur un centre de données ? J’explore cette question indépendamment avec Archon. Ce sont de petites expériences que l’on peut examiner, pas un assistant terminé.',
    goal: 'La batterie dit la vérité',
    goalText: 'Le but est de consommer moins d’énergie pour chaque petit morceau de texte généré par Archon. Nous ne l’avons pas encore mesuré sur iPhone.',
    guide: 'Lire le guide simple', tryDemo: 'Essayer une démo',
    offline: 'Ouvrir le banc / la plage hors ligne',
    g4loCta: 'Ouvrir l’exercice de maths G4LO',
    launchMenu: 'Menu de lancement',
    launchExercise: 'Exercice Archon + G4LO',
    benchmark: 'Laboratoire de test',
    mathReference: 'Référence des maths et des preuves',
    principles: ['Expérience indépendante', 'Question iPhone d’abord', 'Les personnes décident', 'Montrer les limites'],
    mobileCount: 'Expérience de comptage', mobileProject: 'Présentation du projet',
    bibliographyScope: 'Le dépôt 4LO est privé. Les sources citées par Archon comprennent une sélection de cette bibliographie et des liens vers les publications originales. Ici, G4LO désigne les mathématiques de la formule pour un seul problème, pas tout le projet 4LO.',
  },
  ja: {
    skip: '本文へ移動', mainNavigation: 'メインナビゲーション',
    bigfootAlt: 'Bigfoot が先端にピンクの蛾がいる Morgan Company のサーフボードを運んでいます。',
    start: 'はじめに', how: '仕組み', research: '研究を読む', demos: 'デモを試す',
    g4lo: 'G4LO 数学', readProject: 'プロジェクトを読む',
    badge: '独立した実験 · iPhoneを起点に考える',
    title: '確認できる|言語モデル。',
    intro: 'AIをデータセンターに頼らず、1台のスマートフォンのメモリ、発熱、バッテリーの範囲で動かすと何が変わるでしょうか。Archonでは、この問いを独立して調べています。完成したアシスタントではなく、確かめられる小さな実験です。',
    goal: 'バッテリーが現実を示す',
    goalText: '目標は、Archon が生成する文章の小さな単位ごとに使うエネルギーを減らすことです。iPhone での測定はまだ行っていません。',
    guide: 'やさしいガイドを読む', tryDemo: 'モデルのデモを試す',
    offline: 'オフライン実験を開く',
    g4loCta: 'G4LO 数学演習を開く',
    launchMenu: '起動メニュー',
    launchExercise: 'Archon + G4LO 演習',
    benchmark: 'ベンチマーク',
    mathReference: '数学と根拠の資料',
    principles: ['独立した実験', 'iPhoneから考える', '人が決める', '限界も示す'],
    mobileCount: '数え上げ実験', mobileProject: 'プロジェクト概要',
    bibliographyScope: '4LO のリポジトリは非公開です。Archon の引用文献には、4LO の参考文献から選んだ資料と原著へのリンクを掲載しています。ここでの G4LO は 1 つの課題に関する数式であり、4LO 全体ではありません。',
  },
  ko: {
    skip: '본문으로 건너뛰기', mainNavigation: '주요 탐색',
    bigfootAlt: 'Bigfoot이 끝에 분홍색 나방이 있는 Morgan Company 서핑보드를 들고 있습니다.',
    start: '여기서 시작', how: '작동 방식', research: '연구 읽기', demos: '데모 사용하기',
    g4lo: 'G4LO 수학', readProject: '프로젝트 읽기',
    badge: '독립 실험 · 아이폰부터 살펴보기',
    title: '직접 살펴볼 수 있는|언어 모델.',
    intro: 'AI가 데이터센터에 기대지 않고 한 대의 휴대전화 메모리, 발열, 배터리 안에서 작동해야 한다면 무엇이 달라질까요? Archon은 그 질문을 독립적으로 탐구합니다. 완성된 비서가 아니라 직접 살펴볼 수 있는 작은 실험들입니다.',
    goal: '배터리가 현실을 보여줍니다',
    goalText: '목표는 Archon이 생성하는 작은 텍스트 단위마다 에너지를 덜 쓰는 것입니다. 아직 아이폰에서 측정하지 않았습니다.',
    guide: '쉬운 안내부터 보기', tryDemo: '모델 데모 사용하기',
    offline: '오프라인 실험 열기',
    g4loCta: 'G4LO 수학 연습 열기',
    launchMenu: '실행 메뉴',
    launchExercise: 'Archon + G4LO 연습',
    benchmark: '벤치마크 실험실',
    mathReference: '수학 및 근거 안내',
    principles: ['독립 실험', '아이폰부터 살펴보기', '사람이 결정합니다', '한계도 보여줍니다'],
    mobileCount: '개수 읽기 실험', mobileProject: '프로젝트 개요',
    bibliographyScope: '4LO 저장소는 비공개입니다. Archon 인용 문헌에는 4LO 참고 문헌에서 고른 자료와 원문 링크가 포함되어 있습니다. 여기서 G4LO는 한 가지 문제의 수식이며, 4LO 전체를 뜻하지 않습니다.',
  },
  uk: {
    skip: 'Перейти до вмісту', mainNavigation: 'Головна навігація',
    bigfootAlt: 'Бігфут несе дошку для серфінгу Morgan Company із рожевим метеликом на кінці.',
    start: 'Почніть тут', how: 'Як це працює', research: 'Читати дослідження', demos: 'Спробувати демо',
    g4lo: 'Математика G4LO', readProject: 'Читати проєкт',
    badge: 'Незалежний експеримент · спершу питання iPhone',
    title: 'Мовна модель,|яку можна дослідити.',
    intro: 'Що зміниться, якщо ШІ має вміститися в пам’ять, теплові межі та батарею одного телефона, а не покладатися на центр обробки даних? Я незалежно досліджую це питання в Archon. Це невеликі експерименти, які можна перевірити, а не готовий помічник.',
    goal: 'Батарея показує правду',
    goalText: 'Мета — витрачати менше енергії на кожен невеликий фрагмент тексту, який генерує Archon. На iPhone це ще не вимірювали.',
    guide: 'Почати з простого пояснення', tryDemo: 'Спробувати демо моделі',
    offline: 'Відкрити офлайн-лабораторію',
    g4loCta: 'Відкрити математичну вправу G4LO',
    launchMenu: 'Меню запуску',
    launchExercise: 'Вправа Archon + G4LO',
    benchmark: 'Лабораторія тестування',
    mathReference: 'Довідник із математики та доказів',
    principles: ['Незалежний експеримент', 'Спершу питання iPhone', 'Вирішує людина', 'Показуємо межі'],
    mobileCount: 'Експеримент із підрахунком', mobileProject: 'Огляд проєкту',
    bibliographyScope: 'Репозиторій 4LO є приватним. У списку джерел Archon наведено вибрані праці з бібліографії 4LO та посилання на оригінальні публікації. Тут G4LO — це математика формули для однієї проблеми, а не весь проєкт 4LO.',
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
  const [launchMenuOpen, setLaunchMenuOpen] = useState(false);
  const launchButtonRef = useRef<HTMLButtonElement>(null);
  const launchMenuRef = useRef<HTMLDivElement>(null);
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
        (targetId === 'evidence-pilot' || targetId === 'offline-model-lab' || targetId === 'g4lo-math' || targetId === 'iphone-install-guide' || targetId === 'benchmark-lab') &&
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
                { id: "how", label: text.how, href: "#approach" },
                { id: "demos", label: text.demos, href: "#use-archon" },
                { id: "research", label: text.research, href: "#research" },
                { id: "offline", label: text.offline, href: "#offline-model-lab" },
                { id: "exercise", label: text.launchExercise, href: "#g4lo-math" },
                { id: "math-reference", label: text.mathReference, href: mathReferenceUrl },
                { id: "benchmark", label: text.benchmark, href: "#benchmark-lab" },
                { id: "count", label: text.mobileCount, href: "#evidence-pilot" },
                { id: "project", label: text.mobileProject, href: `${repo}/blob/main/README.md`, external: true },
              ].map(({ id, label, href, external }) => (
                <a
                  key={id}
                  href={href}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noreferrer" : undefined}
                  className="flex min-h-12 items-center rounded-sm px-4 py-3 text-sm font-semibold text-morgan-ink hover:bg-morgan-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                  onClick={() => {
                    setLaunchMenuOpen(false);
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
                <a href="#use-archon" className="button-secondary inline-flex items-center gap-3 rounded-sm border border-morgan-line px-6 py-4 text-sm font-semibold" data-testid="link-try-demos">{text.tryDemo} <ArrowDownRight size={16} /></a>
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
              <h2 id="approach-title" className="font-editorial text-5xl leading-[1.02] tracking-[-.04em] md:text-6xl">The model predicts.<br />People decide.</h2>
            </div>
            <div className="max-w-[650px] md:pt-10">
              <p className="text-xl leading-[1.6] text-morgan-ink">A model prediction is not a fact or an instruction. In the count test, compare it with the expected answer. In the geometry exercise, inspect the calculation separately from the model’s guess.</p>
              <p className="mt-6 max-w-[560px] leading-7 text-morgan-ink">These small tests show what matched, what missed, and what remains unknown. Archon does not decide what you should do with an answer.</p>
              <nav className="mt-8 flex flex-wrap gap-3" aria-label="Continue exploring Archon">
                <a href="#evidence-pilot" onClick={focusEvidencePilot} className="button-primary inline-flex min-h-12 items-center gap-2 rounded-sm bg-morgan-yellow px-4 py-3 text-sm font-semibold text-morgan-ink" data-testid="link-story-evidence">See the count test <ArrowDownRight size={16} /></a>
                <a href={mathReferenceUrl} className="inline-flex min-h-12 items-center gap-2 rounded-sm border border-morgan-line px-4 py-3 text-sm font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow" data-testid="link-story-math">Inspect the math <ArrowUpRight size={16} /></a>
                <a href="#research" className="inline-flex min-h-12 items-center gap-2 rounded-sm border border-morgan-line px-4 py-3 text-sm font-semibold text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow" data-testid="link-story-docs">Read the project files <ArrowDownRight size={16} /></a>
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
                    <Code2 size={16} /> Try a small test
                  </p>
                  <h2 id="use-title" className="font-editorial text-4xl tracking-[-.045em] sm:text-5xl">
                    Try a text or count test.
                  </h2>
                  <p className="mt-4 max-w-3xl text-base leading-7 text-morgan-muted">
                    One demo continues a short prompt. The other looks for a count in a note. The model can be wrong; this preview needs the internet.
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

        <section id="research" className="scroll-mt-8 mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]" aria-labelledby="research-title">
          <div className="mb-10 flex flex-col justify-between gap-5 md:mb-14 md:flex-row md:items-end">
            <div><p className="mb-4 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">Read the source</p><h2 id="research-title" className="font-editorial text-5xl tracking-[-.045em] md:text-6xl">See the work behind the demo.</h2></div>
            <div className="max-w-[400px] text-base leading-6 text-morgan-muted">
              <p>Start with the README, follow the sources, or inspect the math and test notes.</p>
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
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-base text-morgan-ink"><a className="footer-link" href={mathReferenceUrl}>Math and evidence reference</a><a className="footer-link" href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer">README</a><a className="footer-link" href={`${repo}/blob/main/docs/works-cited.md`} target="_blank" rel="noreferrer">Works Cited</a><a className="footer-link" href={`${repo}/blob/main/docs/anchor-mathematics.md`} target="_blank" rel="noreferrer">Anchor math</a><a className="footer-link" href={repo} target="_blank" rel="noreferrer">GitHub <ArrowUpRight className="ml-1 inline" size={16} /></a></div>
          </div>
          <div className="flex flex-col gap-2 pt-5 text-sm text-morgan-muted sm:flex-row sm:items-center sm:justify-between"><span>Archon is an open-source language-model project. Anchor is its mathematical foundation.</span><span className="inline-flex items-center gap-2"><Check size={16} /> Preview prompts are not stored or logged.</span></div>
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
