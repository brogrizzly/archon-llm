import { R3Record } from "./components/december-30-r3";
import { ArrowDownRight, ArrowUpRight, BookOpen, Check, Code2, FileText, Github, Menu, X } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AccessibilityProvider,
  AccessibilitySettings,
  useAccessibilityPreferences,
  type SiteLanguage,
} from '@/components/accessibility-settings';
import { LearnJourney } from '@/components/learn-journey';
import { getLearnJourneyContent } from '@/components/learn-journey-content';
import { LabsSectionNavigation } from '@/components/labs-section-navigation';
import { DeviceStudyRecorder } from '@/components/device-study-recorder';
import { EfficiencyCalculator } from '@/components/efficiency-calculator';
import { AmdahlExplorer } from '@/components/amdahl-explorer';
import { useOfflineShellReadiness } from '@/hooks/use-offline-shell-readiness';
import { RaggedCpuBenchmark } from '@/components/ragged-cpu-benchmark';
import { WebGpuForwardLab } from '@/components/webgpu-forward-lab';
import { SiteSearch } from '@/components/site-search';
import { siteRouteCopy } from '@/components/site-route-copy';
import { MicroCorrectnessProposal } from '@/components/micro-correctness-proposal';
import { QuantumNeedleCheckpoint } from '@/components/quantum-needle-checkpoint';
import { RuntimeOverheadCheckpoint } from '@/components/runtime-overhead-checkpoint';
import { ResearchReviewArchive } from '@/components/research-review-archive';
import {
  DecemberEvidenceRecord,
  DecemberResearchStatus,
} from '@/components/december-28-research-checkpoint';
import {
  December29EvidenceRecord,
  December29ResearchStatus,
  LatestResearchCheckpoint,
} from '@/components/december-29-public-research';
import runwayBigfootDecal from '@/assets/brand/runway-msc-bigfoot-decal-144.webp';
import routeCopy from '@/content/release-route-copy.json';
import triangleSliceCopy from '@/content/offline-phone-slice-01-copy.json';
import type { TriangleModelRuntime } from '@/lib/triangle-model-runtime';

const HomeG4loGeometryCalculator = lazy(() =>
  import('@/components/g4lo-geometry-calculator').then((module) => ({
    default: module.HomeG4loGeometryCalculator,
  })),
);
const IndustryApplications = lazy(() =>
  import('@/components/industry-applications').then((module) => ({
    default: module.IndustryApplications,
  })),
);
const ResearchRounds = lazy(() =>
  import('@/components/research-rounds').then((module) => ({
    default: module.ResearchRounds,
  })),
);
const Int4ResearchExplainer = lazy(() =>
  import('@/components/int4-research-explainer').then((module) => ({
    default: module.Int4ResearchExplainer,
  })),
);
const PublicDemo = lazy(() =>
  import('@/components/public-demo').then((module) => ({ default: module.PublicDemo })),
);
const EvidencePilotPreview = lazy(() =>
  import('@/components/evidence-pilot-preview').then((module) => ({ default: module.EvidencePilotPreview })),
);
const G4loQuantizedExercise = lazy(() =>
  import('@/components/g4lo-quantized-exercise').then((module) => ({ default: module.G4loQuantizedExercise })),
);
const DynamicPatchingLab = lazy(() =>
  import('@/components/dynamic-patching-lab').then((module) => ({
    default: module.DynamicPatchingLab,
  })),
);
const BackpropagationLab = lazy(() =>
  import('@/components/backpropagation-lab').then((module) => ({
    default: module.BackpropagationLab,
  })),
);
const OfflinePhoneSlice01 = lazy(() =>
  import('@/components/offline-phone-slice-01').then((module) => ({
    default: module.OfflinePhoneSlice01,
  })),
);

const repo = 'https://github.com/brogrizzly/archon-llm';
const mathReferenceUrl = `${import.meta.env.BASE_URL}math/`;
const evidencePageUrl = `${import.meta.env.BASE_URL}evidence/`;
const labsPageUrl = `${import.meta.env.BASE_URL}labs/`;
const learnPageUrl = `${import.meta.env.BASE_URL}learn/`;
const supportPageUrl = `${import.meta.env.BASE_URL}support/`;
const productionOrigin = 'https://archon-llm.replit.app';
const routeMetadata = {
  '/': {
    title: 'Archon — A language model you can inspect',
    description: 'Archon is an open-source edge AI prototype exploring quantized local inference, inspectable mathematics, and resource limits.',
  },
  '/evidence': {
    title: 'Archon Research & testing',
    description: 'Dated Archon research evidence, methods, downloadable artifacts, and explicit limits.',
  },
  '/research': {
    title: 'Archon research roadmap',
    description: 'Archon’s seven research rounds, evidence rules, and open architecture questions.',
  },
  '/labs': {
    title: 'Archon Device Lab',
    description: 'Manual, bounded Archon model experiments, reproducible CPU references, and iPhone setup notes.',
  },
  '/learn': {
    title: 'Learn Archon',
    description: 'A plain-language guide to Archon, model proposals, evidence, mathematics, and human authority.',
  },
  '/math': {
    title: 'Archon math and evidence guide',
    description: 'Mathematical definitions, worked examples, and bounded interactive calculators for Archon research.',
  },
  '/support': {
    title: 'Support Archon research',
    description: 'Research sponsorship and technical partnership context for Archon’s proposed model-agnostic architecture.',
  },
};

function normalizeRoutePath(pathname: string) {
  const basePath = new URL(import.meta.env.BASE_URL, window.location.origin).pathname;
  const prefix = basePath.endsWith('/') ? basePath : `${basePath}/`;
  if (pathname === basePath || pathname === prefix) return '/';
  const routePath = pathname.startsWith(prefix) ? `/${pathname.slice(prefix.length)}` : pathname;
  return routePath.length > 1 ? routePath.replace(/\/+$/, '') : routePath;
}

function setPageMetadata(pathname: string) {
  const route = routeMetadata[pathname as keyof typeof routeMetadata] ?? routeMetadata['/'];
  const canonicalPath = pathname !== "/" && !pathname.endsWith("/") ? `${pathname}/` : pathname;
  const canonical = new URL(canonicalPath, productionOrigin).href;
  document.title = route.title;

  const setMeta = (selector: string, key: string, value: string) => {
    let element = document.head.querySelector<HTMLMetaElement>(selector);
    if (!element) {
      element = document.createElement('meta');
      element.setAttribute(selector.startsWith('meta[property=') ? 'property' : 'name', key);
      document.head.append(element);
    }
    element.content = value;
  };
  setMeta('meta[name="description"]', 'description', route.description);
  setMeta('meta[property="og:title"]', 'og:title', route.title);
  setMeta('meta[property="og:description"]', 'og:description', route.description);
  setMeta('meta[property="og:url"]', 'og:url', canonical);

  let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.rel = 'canonical';
    document.head.append(canonicalLink);
  }
  canonicalLink.href = canonical;
}
const docs = [
  { number: '01', title: 'Project overview', detail: 'What the project is building', href: `${repo}/blob/main/README.md`, icon: BookOpen },
  { number: '02', title: 'System positioning', detail: 'Component roles, design goals, and current limits', href: `${repo}/blob/main/docs/archon-positioning-2026-12-05.md`, icon: FileText },
  { number: '03', title: 'Archon Works Cited', detail: 'Selected works and original sources · MLA 9', href: `${repo}/blob/main/docs/works-cited.md`, icon: BookOpen },
  { number: '04', title: 'Anchor formula notes', detail: 'The original formula; some terms remain unresolved', href: `${repo}/blob/main/docs/anchor-mathematics.md`, icon: FileText },
  { number: '05', title: 'Project documents', detail: 'Plans, experiments, and model notes', href: `${repo}/tree/main/docs`, icon: FileText },
  { number: '06', title: 'G4LO formula review', detail: 'One issue-specific formula within a wider environment', href: `${repo}/blob/main/docs/4lo-math-scan.md`, icon: FileText },
  { number: '07', title: '2B candidate parameter count', detail: 'An exact count for a proposed, untrained architecture', href: `${repo}/blob/main/docs/archon-2b-parameter-ledger.md`, icon: FileText },
];

type HomePathCopy = {
  title: string;
  detail: string;
};

type HomeStatusCopy = {
  label: string;
  value: string;
  detail: string;
  footnote?: boolean;
};

const homePresentation: Record<SiteLanguage, {
  positioning: string;
  subtitle: string;
  destinationsTitle: string;
  destinations: [HomePathCopy, HomePathCopy, HomePathCopy, HomePathCopy, HomePathCopy];
  evidenceTitle: string;
  evidence: HomeStatusCopy[];
  evidenceNote: string;
}> = {
  "en-US": {
    positioning: "An open-source edge AI prototype exploring quantized local inference.",
    subtitle: "Small enough to run. Open enough to verify. Rigorous enough to test.",
    destinationsTitle: "Explore Archon",
    destinations: [
      { title: "Run Archon", detail: "Browser-local pilot · retrieve on request" },
      { title: "Research & testing", detail: "Seven proposed rounds · evidence kept separate" },
      { title: "Explore Anchor", detail: "Math notes · formula unresolved" },
      { title: "Device lab", detail: "Browser tests · phone checks manual" },
      { title: "Inspect Ledger", detail: "Evidence and open questions" },
    ],
    evidenceTitle: "Historical evidence · 4 December 2026",
    evidence: [
      { label: "INT8 FILE", value: "71.8% smaller", detail: "than the F32 reference" },
      { label: "2B CANDIDATE", value: "Counted, not trained", detail: "no trained 2B weights" },
      { label: "PHYSICAL IPHONE", value: "Validation pending", detail: "no phone benchmark" },
      { label: "HOST OUTPUT AGREEMENT", value: "19/20*", detail: "F32/INT8 raw text matched", footnote: true },
    ],
    evidenceNote: "The * marks the original host PyTorch CPU comparison: 19 of 20 fixed prompts produced identical raw completions from the F32 and experimental INT8 files. That is output agreement—not correctness or phone performance. The 71.8% figure compares file sizes only; this browser runtime dequantizes weights for floating-point computation.",
  },
  "en-GB": {
    positioning: "An open-source edge AI prototype exploring quantized local inference.",
    subtitle: "Small enough to run. Open enough to verify. Rigorous enough to test.",
    destinationsTitle: "Explore Archon",
    destinations: [
      { title: "Run Archon", detail: "Browser-local pilot · retrieve on request" },
      { title: "Research & testing", detail: "Seven proposed rounds · evidence kept separate" },
      { title: "Explore Anchor", detail: "Math notes · formula unresolved" },
      { title: "Device lab", detail: "Browser tests · phone checks manual" },
      { title: "Inspect Ledger", detail: "Evidence and open questions" },
    ],
    evidenceTitle: "Historical evidence · 4 December 2026",
    evidence: [
      { label: "INT8 FILE", value: "71.8% smaller", detail: "than the F32 reference" },
      { label: "2B CANDIDATE", value: "Counted, not trained", detail: "no trained 2B weights" },
      { label: "PHYSICAL IPHONE", value: "Validation pending", detail: "no phone benchmark" },
      { label: "HOST OUTPUT AGREEMENT", value: "19/20*", detail: "F32/INT8 raw text matched", footnote: true },
    ],
    evidenceNote: "The * marks the original host PyTorch CPU comparison: 19 of 20 fixed prompts produced identical raw completions from the F32 and experimental INT8 files. That is output agreement—not correctness or phone performance. The 71.8% figure compares file sizes only; this browser runtime dequantises weights for floating-point computation.",
  },
  es: {
    positioning: "Un prototipo de investigación de IA inspeccionable con inferencia cuantizada experimental.",
    subtitle: "Lo bastante pequeño para ejecutarse. Transparente para inspeccionarlo. Riguroso para probarlo.",
    destinationsTitle: "Explora Archon",
    destinations: [
      { title: "Ejecutar Archon", detail: "Modelo local del navegador · descargar al solicitarlo" },
      { title: "Investigación y pruebas", detail: "Siete rondas propuestas · evidencia separada" },
      { title: "Explorar Anchor", detail: "Notas matemáticas · fórmula sin resolver" },
      { title: "Laboratorio de dispositivos", detail: "Pruebas en navegador · móvil manual" },
      { title: "Inspeccionar Ledger", detail: "Evidencia y preguntas abiertas" },
    ],
    evidenceTitle: "Evidencia histórica · 4 de diciembre de 2026",
    evidence: [
      { label: "ARCHIVO INT8", value: "71,8 % más pequeño", detail: "que la referencia F32" },
      { label: "CANDIDATO 2B", value: "Contado, no entrenado", detail: "sin pesos 2B entrenados" },
      { label: "IPHONE FÍSICO", value: "Validación pendiente", detail: "sin pruebas en teléfono" },
      { label: "ACUERDO DE SALIDA EN HOST", value: "19/20*", detail: "texto F32/INT8 idéntico", footnote: true },
    ],
    evidenceNote: "El * señala la comparación original con PyTorch en la CPU del ordenador: 19 de 20 solicitudes fijas produjeron respuestas sin procesar idénticas con los archivos F32 e INT8 experimental. Coincidir no demuestra que sean correctas ni mide el rendimiento en un teléfono. El 71,8 % solo compara tamaños de archivo; el navegador convierte los pesos a coma flotante para calcular.",
  },
  fr: {
    positioning: "Un prototype de recherche en IA inspectable, avec une inférence quantifiée expérimentale.",
    subtitle: "Assez petit pour fonctionner. Assez transparent pour être inspecté. Assez rigoureux pour être testé.",
    destinationsTitle: "Explorer Archon",
    destinations: [
      { title: "Lancer Archon", detail: "Modèle local du navigateur · téléchargement sur demande" },
      { title: "Recherche et tests", detail: "Sept étapes proposées · preuves séparées" },
      { title: "Explorer Anchor", detail: "Notes de maths · formule non résolue" },
      { title: "Laboratoire d’appareils", detail: "Tests navigateur · téléphone manuel" },
      { title: "Inspecter le Ledger", detail: "Preuves et questions ouvertes" },
    ],
    evidenceTitle: "Résultats historiques · 4 décembre 2026",
    evidence: [
      { label: "FICHIER INT8", value: "71,8 % plus petit", detail: "que la référence F32" },
      { label: "CANDIDAT 2B", value: "Compté, non entraîné", detail: "aucun poids 2B entraîné" },
      { label: "IPHONE PHYSIQUE", value: "Validation en attente", detail: "aucun test sur téléphone" },
      { label: "ACCORD DES SORTIES HÔTE", value: "19/20*", detail: "texte brut F32/INT8 identique", footnote: true },
    ],
    evidenceNote: "Le * signale la comparaison d’origine avec PyTorch CPU sur l’ordinateur : 19 requêtes fixes sur 20 ont produit des sorties brutes identiques avec les fichiers F32 et INT8 expérimentaux. Cette concordance ne prouve ni l’exactitude ni les performances sur téléphone. Les 71,8 % comparent seulement la taille des fichiers ; le navigateur reconvertit les poids en virgule flottante pour calculer.",
  },
  ja: {
    positioning: "実験的な量子化推論を備えた、検証可能なAI研究プロトタイプ。",
    subtitle: "実行できる小ささ。検証できる透明性。試験に耐える厳密さ。",
    destinationsTitle: "Archonを探る",
    destinations: [
      { title: "Archonを実行", detail: "ブラウザー内のモデル · 操作後に取得" },
      { title: "研究とテスト", detail: "提案中の7段階 · 証拠は分けて表示" },
      { title: "Anchorを探る", detail: "数式ノート · 式は未解決" },
      { title: "端末ラボ", detail: "ブラウザ試験 · 実機試験は未実施" },
      { title: "Ledgerを確認", detail: "証拠と未解決の質問" },
    ],
    evidenceTitle: "過去の結果 · 2026年12月4日",
    evidence: [
      { label: "INT8ファイル", value: "71.8%小さい", detail: "F32参照との比較" },
      { label: "2B候補", value: "数えたが未訓練", detail: "訓練済み2B重みなし" },
      { label: "実機iPhone", value: "検証待ち", detail: "端末ベンチマークなし" },
      { label: "ホスト出力の一致", value: "19/20*", detail: "F32/INT8の生テキストが一致", footnote: true },
    ],
    evidenceNote: "* は、ホストのPyTorch CPUで行った元の比較を示します。固定入力20件のうち19件で、F32と実験的なINT8の生の出力が一致しました。一致は正しさやスマートフォンでの性能を証明しません。71.8%はファイルサイズの比較のみで、現在のブラウザ実行では重みを浮動小数点に変換して計算します。",
  },
  ko: {
    positioning: "실험적 양자화 추론을 포함한, 검증 가능한 AI 연구 프로토타입.",
    subtitle: "실행할 수 있을 만큼 작게. 살펴볼 수 있을 만큼 투명하게. 시험할 수 있을 만큼 엄격하게.",
    destinationsTitle: "Archon 둘러보기",
    destinations: [
      { title: "Archon 실행", detail: "브라우저 로컬 모델 · 요청 후 가져오기" },
      { title: "연구 및 테스트", detail: "제안된 7개 단계 · 근거를 구분해 표시" },
      { title: "Anchor 살펴보기", detail: "수학 노트 · 공식 미해결" },
      { title: "기기 실험실", detail: "브라우저 테스트 · 실제 기기 테스트 대기" },
      { title: "Ledger 확인", detail: "근거와 미해결 질문" },
    ],
    evidenceTitle: "과거 결과 · 2026년 12월 4일",
    evidence: [
      { label: "INT8 파일", value: "71.8% 더 작음", detail: "F32 기준과 비교" },
      { label: "2B 후보", value: "개수만 계산, 미훈련", detail: "훈련된 2B 가중치 없음" },
      { label: "실제 iPhone", value: "검증 대기", detail: "기기 벤치마크 없음" },
      { label: "호스트 출력 일치", value: "19/20*", detail: "F32/INT8 원시 텍스트 일치", footnote: true },
    ],
    evidenceNote: "*는 호스트 PyTorch CPU에서 진행한 최초 비교를 뜻합니다. 고정 프롬프트 20개 중 19개에서 F32와 실험적 INT8의 원시 출력이 동일했습니다. 출력 일치는 정답이나 휴대전화 성능을 증명하지 않습니다. 71.8%는 파일 크기만 비교하며 현재 브라우저 런타임은 계산할 때 가중치를 부동소수점으로 변환합니다.",
  },
  uk: {
    positioning: "Експериментальний прототип досліджень ШІ, який можна перевірити, з дослідницьким квантованим виведенням.",
    subtitle: "Достатньо малий для запуску. Прозорий для перевірки. Достатньо строгий для тестування.",
    destinationsTitle: "Дослідити Archon",
    destinations: [
      { title: "Запустити Archon", detail: "Модель у браузері · завантаження за запитом" },
      { title: "Дослідження й тестування", detail: "Сім запропонованих раундів · докази окремо" },
      { title: "Дослідити Anchor", detail: "Математичні нотатки · формулу не розв’язано" },
      { title: "Лабораторія пристроїв", detail: "Тести в браузері · телефон окремо" },
      { title: "Перевірити Ledger", detail: "Докази й відкриті питання" },
    ],
    evidenceTitle: "Історичні результати · 4 грудня 2026 року",
    evidence: [
      { label: "ФАЙЛ INT8", value: "на 71,8 % менший", detail: "за еталон F32" },
      { label: "КАНДИДАТ 2B", value: "Порахований, не навчений", detail: "ваг 2B після навчання немає" },
      { label: "ФІЗИЧНИЙ IPHONE", value: "Перевірка очікується", detail: "тесту на телефоні немає" },
      { label: "ЗБІГ ВИХОДІВ НА ХОСТІ", value: "19/20*", detail: "сирий текст F32/INT8 збігся", footnote: true },
    ],
    evidenceNote: "* позначає початкове порівняння на хості з PyTorch CPU: у 19 із 20 фіксованих запитів сирі виходи F32 та експериментального INT8 були однаковими. Збіг не доводить правильність і не вимірює роботу на телефоні. 71,8 % — це лише порівняння розміру файлів; браузер перетворює ваги для обчислень із рухомою комою.",
  },
};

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
  researchTesting: string;
  badge: string;
  title: string;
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
    researchTesting: 'Research & testing',
    badge: 'Independent experiment · iPhone-first',
    title: 'A language model you can inspect.',
    goal: 'Battery is truth.',
    goalText: 'Design goal: reduce energy per generated token. No iPhone measurement yet.',
    guide: 'Read the beginner guide', tryDemo: 'Try the text generator',
    offline: 'Open the offline model bench',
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
    researchTesting: 'Research & testing',
    badge: 'Independent experiment · iPhone-first',
    title: 'A language model you can inspect.',
    goal: 'Battery is truth.',
    goalText: 'Design goal: reduce energy per generated token. No iPhone measurement yet.',
    guide: 'Read the beginner guide', tryDemo: 'Try the text generator',
    offline: 'Open the offline model bench',
    launchMenu: 'Launch menu',
    launchExercise: 'G4LO 3–4–5 math exercise',
    benchmark: 'Benchmark Lab',
    mathReference: 'Math guide & test evidence',
    principles: ['Independent experiment', 'iPhone-first question', 'People decide', 'Show the limits'],
    mobileCount: 'Count-reading test',
    bibliographyScope: 'The 4LO repository is private, so Archon cites selected original sources in its own Works Cited. G4LO is the broader foundational architecture; the formula exercise here covers one issue-specific part, not the whole environment.',
  },
  es: {
    skip: 'Saltar al contenido', mainNavigation: 'Navegación principal',
    bigfootAlt: 'Bigfoot lleva la tabla de surf de Morgan Company con una polilla rosa en la punta.',
    start: 'Guía para principiantes', research: 'Fuentes y archivos del proyecto',
    researchTesting: 'Investigación y pruebas',
    badge: 'Experimento independiente · pregunta centrada en iPhone',
    title: 'Un modelo de lenguaje que puedes inspeccionar.',
    goal: 'La batería dice la verdad.',
    goalText: 'Meta de diseño: reducir la energía por token generado. Aún no hay mediciones en iPhone.',
    guide: 'Leer la guía para principiantes', tryDemo: 'Probar el generador de texto',
    offline: 'Abrir el laboratorio de modelos sin conexión',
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
    researchTesting: 'Recherche et tests',
    badge: 'Expérience indépendante · approche iPhone d’abord',
    title: 'Un modèle linguistique que vous pouvez inspecter.',
    goal: 'La batterie dit la vérité.',
    goalText: 'Objectif de conception : réduire l’énergie par jeton généré. Pas encore de mesure sur iPhone.',
    guide: 'Lire le guide pour débuter', tryDemo: 'Essayer le générateur de texte',
    offline: 'Ouvrir le laboratoire de modèles hors ligne',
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
    researchTesting: '研究とテスト',
    badge: '独立した実験 · iPhoneを起点に考える',
    title: '調べられる言語モデル。',
    goal: 'バッテリーが真実を示す。',
    goalText: '設計目標：生成トークンあたりのエネルギーを減らすこと。iPhoneでの測定はまだありません。',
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
    researchTesting: '연구 및 테스트',
    badge: '독립 실험 · 아이폰부터 살펴보기',
    title: '살펴볼 수 있는 언어 모델.',
    goal: '배터리가 진실을 보여줍니다.',
    goalText: '설계 목표: 생성 토큰당 에너지 사용을 줄이는 것입니다. 아직 iPhone에서 측정하지 않았습니다.',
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
    researchTesting: 'Дослідження й тестування',
    badge: 'Незалежний експеримент · спершу питання iPhone',
    title: 'Мовна модель, яку можна перевірити.',
    goal: 'Батарея показує правду.',
    goalText: 'Мета розробки: зменшити енергію на згенерований токен. На iPhone це ще не вимірювали.',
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
  const chatLabel = language === 'es'
    ? 'Abrir el chat local de Archon'
    : language === 'fr'
      ? 'Ouvrir le chat local Archon'
      : language === 'ja'
        ? 'Archon のローカルチャットを開く'
        : language === 'ko'
          ? 'Archon 로컬 채팅 열기'
          : language === 'uk'
            ? 'Відкрити локальний чат Archon'
            : 'Open Archon local chat';
  return (
    <div className="brand-mark inline-flex items-center gap-3">
      <a
        href={`${labsPageUrl}#archon-chat`}
        className="inline-flex min-h-12 min-w-12 items-center justify-center"
        aria-label={chatLabel}
        onClick={() => window.dispatchEvent(new Event("archon-open-chat"))}
        data-testid="link-archon-chat"
      >
        <span className="brand-monogram grid h-10 w-10 place-items-center font-code text-[15px]">A</span>
      </a>
      <a href={`${import.meta.env.BASE_URL}`} className="brand-home-link inline-flex shrink-0 items-center gap-3 whitespace-nowrap" aria-label={homeLabel} data-testid="link-archon-home">
        <span className="brand-wordmark shrink-0 whitespace-nowrap text-[17px] font-semibold tracking-[-.04em]">Archon<span className="text-morgan-yellow">.</span></span>
        <img className="brand-mascot h-auto max-h-11 w-10 shrink-0 object-contain sm:w-16" src={runwayBigfootDecal} width="144" height="88" alt="" aria-hidden="true" />
      </a>
    </div>
  );
}

type MainPage = "home" | "learn" | "evidence" | "labs" | "math" | "support";

function RouteHeader({ currentPage, sticky = false }: { currentPage: MainPage; sticky?: boolean }) {
  const { language } = useAccessibilityPreferences();
  const routeText = siteRouteCopy[language];
  const currentPageLabel = currentPage;
  const [menuOpen, setMenuOpen] = useState(false);
  const [accessibilityPortalRoot, setAccessibilityPortalRoot] = useState<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    const focusable = () =>
      Array.from(drawerRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? [])
        .filter((element) => element.getClientRects().length > 0);
    focusable()[0]?.focus({ preventScroll: true });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        menuButtonRef.current?.focus({ preventScroll: true });
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  const links = (
    <>
      <a href={`${import.meta.env.BASE_URL}`} aria-current={currentPageLabel === "home" ? "page" : undefined}>{routeText.home}</a>
      <a href={learnPageUrl} aria-current={currentPageLabel === "learn" ? "page" : undefined}>{routeText.learn}</a>
      <a href={evidencePageUrl} aria-current={currentPageLabel === "evidence" ? "page" : undefined}>{routeText.evidence}</a>
      <a href={labsPageUrl} aria-current={currentPageLabel === "labs" ? "page" : undefined}>{routeText.labs}</a>
      <a href={mathReferenceUrl} aria-current={currentPageLabel === "math" ? "page" : undefined}>{routeText.math}</a>
      <a href={supportPageUrl} aria-current={currentPageLabel === "support" ? "page" : undefined}>{routeText.support}</a>
      <a href={`${import.meta.env.BASE_URL}legal/`}>{routeText.legal}</a>
    </>
  );

  return (
    <header className={`site-header portal-header relative z-20 mx-auto max-w-[1440px] px-3 py-2 sm:px-5 md:px-12 lg:px-[7.4%]${sticky ? " labs-site-header" : ""}`}>
      <Mark />
      <nav className="site-header-research-nav portal-desktop-nav" aria-label={routeText.mainNavigation} lang={language}>
        {links}
      </nav>
      <SiteSearch />
      <AccessibilitySettings portalRoot={accessibilityPortalRoot} />
      <div className="portal-accessibility-overlay-root" ref={setAccessibilityPortalRoot} />
      <button
        ref={menuButtonRef}
        className="portal-menu-toggle"
        type="button"
        aria-label={menuOpen ? routeText.mainMenuClose : routeText.mainMenuOpen}
        aria-expanded={menuOpen}
        aria-controls="portal-mobile-nav"
        onClick={() => {
          if (menuOpen) {
            setMenuOpen(false);
            menuButtonRef.current?.focus({ preventScroll: true });
          } else {
            setMenuOpen(true);
          }
        }}
        data-testid="portal-menu-toggle"
      >
        {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        <span className="sr-only">{menuOpen ? routeText.mainMenuClose : routeText.mainNavigation}</span>
      </button>
      <nav
        ref={drawerRef}
        id="portal-mobile-nav"
        className="portal-mobile-drawer"
        aria-label={routeText.mainNavigation}
        hidden={!menuOpen}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setMenuOpen(false);
        }}
      >
        {links}
      </nav>
    </header>
  );
}

type FooterBuildMetadata = {
  commitSha: string;
  identity: string;
  builtAt: string;
};

function FooterBuildIdentity() {
  const buildInfoUrl = `${import.meta.env.BASE_URL}build-info.json`;
  const [build, setBuild] = useState<FooterBuildMetadata | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(buildInfoUrl, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as Partial<FooterBuildMetadata>;
      })
      .then((metadata) => {
        if (
          metadata &&
          typeof metadata.commitSha === "string" &&
          /^[a-f0-9]{40}$/.test(metadata.commitSha) &&
          typeof metadata.identity === "string" &&
          typeof metadata.builtAt === "string"
        ) {
          setBuild({
            commitSha: metadata.commitSha,
            identity: metadata.identity,
            builtAt: metadata.builtAt,
          });
        }
      })
      .catch(() => {
        // The linked build-info document remains available when fetch is offline.
      });
    return () => controller.abort();
  }, [buildInfoUrl]);

  return (
    <p className="portal-build-identity" data-testid="footer-build-identity">
      Source/build:{" "}
      {build ? (
        <>
          <a href={buildInfoUrl} aria-label={`Build ${build.identity}, source commit ${build.commitSha}`}>
            <code>{build.commitSha}</code>
          </a>
          {" · "}
          <span>{build.identity}</span>
          {" · "}
          <time dateTime={build.builtAt}>{build.builtAt}</time>
        </>
      ) : (
        <a href={buildInfoUrl}>Open generated build metadata</a>
      )}
    </p>
  );
}

function RouteFooter({ currentPage }: { currentPage: MainPage }) {
  const { language } = useAccessibilityPreferences();
  const text = siteRouteCopy[language];
  return (
    <footer className="portal-site-footer" lang={language}>
      <nav
        className="portal-site-footer-nav mx-auto flex max-w-[1440px] flex-wrap gap-x-6 gap-y-2 px-5 py-7 md:px-12 lg:px-[7.4%]"
        aria-label={text.footerNavigation}
      >
        <a className="footer-link min-h-11" href={import.meta.env.BASE_URL} aria-current={currentPage === "home" ? "page" : undefined}>{text.home}</a>
        <a className="footer-link min-h-11" href={learnPageUrl} aria-current={currentPage === "learn" ? "page" : undefined}>{text.learn}</a>
        <a className="footer-link min-h-11" href={evidencePageUrl} aria-current={currentPage === "evidence" ? "page" : undefined}>{text.evidence}</a>
        <a className="footer-link min-h-11" href={labsPageUrl} aria-current={currentPage === "labs" ? "page" : undefined}>{text.labs}</a>
        <a className="footer-link min-h-11" href={mathReferenceUrl} aria-current={currentPage === "math" ? "page" : undefined}>{text.math}</a>
        <a className="footer-link min-h-11" href={supportPageUrl} aria-current={currentPage === "support" ? "page" : undefined}>{text.support}</a>
        <a className="footer-link min-h-11" href={`${import.meta.env.BASE_URL}legal/`}>{text.legal}</a>
      </nav>
      <FooterBuildIdentity />
    </footer>
  );
}

function LearnPage() {
  const { language } = useAccessibilityPreferences();
  const learnContent = getLearnJourneyContent(language);
  return (
    <div className="archon-site min-h-[100dvh] bg-morgan-page text-morgan-ink">
      <a href="#main" className="sr-only z-50 rounded bg-morgan-blue px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        {siteRouteCopy[language].skip}
      </a>
      <RouteHeader currentPage="learn" />
      <main id="main" tabIndex={-1} lang={language} className="portal-learn-page">
        <header className="portal-page-intro mx-auto max-w-[1120px] px-5 py-8 md:px-12">
          <p lang={language} className="font-code text-[13px] uppercase tracking-[.14em] text-morgan-yellow">{siteRouteCopy[language].learnEyebrow}</p>
          <h1 className="portal-page-title mt-2 font-editorial">{siteRouteCopy[language].learn} Archon</h1>
          <p lang={language} className="mt-3 max-w-3xl leading-7 text-morgan-muted">
            {siteRouteCopy[language].learnIntro}
          </p>
        </header>
        <LearnJourney
          {...learnContent}
          language={language}
          links={{ lab: `${labsPageUrl}#device-study`, math: mathReferenceUrl, evidence: evidencePageUrl, demo: `${import.meta.env.BASE_URL}#use-archon` }}
        />
      </main>
      <RouteFooter currentPage="learn" />
    </div>
  );
}

function SupportPage() {
  const { language } = useAccessibilityPreferences();
  const routeText = siteRouteCopy[language];
  return (
    <div className="archon-site min-h-[100dvh] bg-morgan-page text-morgan-ink">
      <a href="#main" className="sr-only z-50 rounded bg-morgan-blue px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">{routeText.skip}</a>
      <RouteHeader currentPage="support" />
      <main id="main" tabIndex={-1} lang="en" className="static-reader portal-support">
        <header className="portal-page-intro">
          <p className="font-code text-[13px] uppercase tracking-[.14em]">Research sponsorship · strategic technical partnerships</p>
          <h1 className="portal-page-title">Support the Project</h1>
          <p>Archon is research in progress. This page invites support for research and validation, not investment or equity. No checkout, payment flow, funding target, or contact channel is offered here. This site does not process or accept payments.</p>
          {language !== "en-US" ? (
            <p lang={language} data-testid="support-language-scope">{routeText.supportLanguageScope}</p>
          ) : null}
        </header>
        <section id="support-the-project" aria-labelledby="complementing-intelligence-title">
          <h2 id="complementing-intelligence-title">Complementing Intelligence, Not Competing With It</h2>
          <p>Archon's thesis does not depend on outperforming established open-weight models like Qwen or Llama. Instead, it treats those models as interchangeable proposal layers—shifting the proposition from competing with foundation-model labs to building complementary infrastructure that makes their outputs usable and accountable.</p>
          <p>A quantized language model paired with a JSON schema validator can enforce syntax, but structural validity alone does not establish mathematical correctness, execution authority, resource efficiency, or reproducibility. Archon investigates the deterministic infrastructure around probabilistic models:</p>
          <ul>
            <li><strong>Deterministic validation (MathCore):</strong> Mathematical verification of proposed outputs before execution.</li>
            <li><strong>Explicit human authority (ProofGate):</strong> Clear boundaries separating model proposals from authorized actions.</li>
            <li><strong>Replayable evidence (Ledger):</strong> Append-only, independently auditable execution records.</li>
            <li><strong>Resource-aware execution:</strong> Bounded compute and energy budgets for consumer hardware.</li>
            <li><strong>Modular skill cartridges:</strong> Specialized capabilities that swap in without retraining the base model.</li>
            <li><strong>Offline-first deployment:</strong> Local inference without cloud dependence.</li>
          </ul>
          <ul aria-label="Evidence status qualifications">
            <li>Schema validation checks structure; it does not establish that a claim is true.</li>
            <li>MathCore checks specified contracts, not arbitrary truth.</li>
            <li>Ledger audit and replay depend on the implemented storage and verification.</li>
            <li>Local compute still consumes energy; resource budgets require measurements.</li>
            <li>Cartridges and external integrations remain research targets unless verified.</li>
            <li>A browser label does not authenticate human authority; offline behavior is not a claim about every route or integration.</li>
          </ul>
          <p>Within this architecture, existing open-weight models are potential participants rather than competitors. Archon's experimental model provides a controlled testbed for studying these principles at the architecture and learning levels, while G4LO and Anchor explore their application at the runtime and governance levels.</p>
          <p>The opportunity is not necessarily owning the largest model—it is building the verification and execution infrastructure that makes intelligence from multiple providers more reliable, auditable, and deployable. We welcome research sponsorship and strategic partnerships to investigate, validate, and develop these possibilities.</p>
          <p>We also welcome technical partnerships for focused research and validation.</p>
        </section>
        <section id="model-agnostic-architecture-title" aria-labelledby="architecture-title">
          <h2 id="architecture-title">Proposed Model-Agnostic Architecture</h2>
          <p><strong>Status:</strong> Proposed research architecture, not a claim of completed third-party integrations.</p>
          <div className="table-scroll support-architecture-scroll" role="region" aria-label="Proposed architecture table; scroll horizontally if needed" tabIndex={0}>
            <table>
              <caption>Proposed layers, roles, and components or targets</caption>
              <thead><tr><th scope="col">Layer</th><th scope="col">Role</th><th scope="col">Components / Targets</th></tr></thead>
              <tbody>
                <tr><th scope="row">Model Layer</th><td>Probabilistic proposal generation</td><td>Open-weight models (Qwen, Llama), Archon experimental models</td></tr>
                <tr><th scope="row">Governance &amp; Runtime Layer</th><td>Validation, authority, and accounting</td><td>G4LO, Anchor, MathCore, ProofGate, Ledger, resource budgets</td></tr>
                <tr><th scope="row">Application Layer</th><td>Local execution environments</td><td>Edge apps, agentic systems, interactive simulations, offline workflows</td></tr>
              </tbody>
            </table>
            <p>Scroll horizontally to view all three architecture columns.</p>
          </div>
          <ul>
            <li>JSON schema validation is structural; it does not establish that a claim is true.</li>
            <li>Ledger audit and replay depend on persistent records and tested implementation.</li>
            <li>Resource and energy budgets require defined hardware inputs and actual measurements.</li>
            <li>External integrations and modular cartridges are research targets unless verified in a tested integration.</li>
          </ul>
        </section>
        <section id="support-project-wedge-title" aria-labelledby="wedge-title">
          <h2 id="wedge-title">Where the Wedge Exists</h2>
          <p>If external models can integrate cleanly into this governance layer, every improvement in upstream open-weight intelligence strengthens the ecosystem rather than obsoleting it.</p>
          <p>Any durable moat would come from validated mathematical contracts, reusable runtime integrations, accumulated experimental evidence, and developer adoption—not from owning a standalone schema validator or a single open-source model. Those advantages remain research hypotheses until benchmarked against existing agentic harnesses and validation frameworks.</p>
          <p><strong>Don't compete with the intelligence layer. Build the infrastructure that makes intelligence accountable, deployable, and more valuable.</strong></p>
          <p>Research sponsorship supports research and validation, not an equity solicitation. This is a technical-partnership invitation, not an investment opportunity. This site does not process or accept payments.</p>
        </section>
        <section
          id="founders-collection"
          className="founders-collection"
          aria-labelledby="founders-collection-title"
          data-testid="founders-collection"
        >
          <div className="founders-collection-heading">
            <div>
              <p className="founders-collection-kicker">Morgan Company · Founder’s Collection</p>
              <h2 id="founders-collection-title">A small collection, still in the works.</h2>
              <p>This proposed merchandise collection is separate from research sponsorship and the open-source project. The artwork is a brand reference, not a product photograph.</p>
            </div>
            <figure className="founders-collection-art">
              <img
                src={`${import.meta.env.BASE_URL}assets/runway-msc-bigfoot-decal-144.webp`}
                width="144"
                height="82"
                loading="lazy"
                decoding="async"
                alt="Owner-approved Morgan Company Bigfoot and surfboard decal; brand artwork, not a photograph of either proposed product."
              />
              <figcaption>Morgan Company artwork · collection reference</figcaption>
            </figure>
          </div>
          <div className="founders-collection-products">
            <article className="founders-collection-product">
              <p className="founders-collection-status">Coming Soon</p>
              <h3>Founder’s Edition Hoodie</h3>
              <p><strong>Proposed price:</strong> $500</p>
            </article>
            <article className="founders-collection-product">
              <p className="founders-collection-status">Coming Soon</p>
              <h3>Morgan Company Stickers</h3>
              <p><strong>Proposed price:</strong> $5</p>
            </article>
          </div>
          <p className="founders-collection-disclosure">
            A Printify Pop-Up Store is planned but is not configured or linked. Product specifications, availability, fulfillment, returns, and any external store’s privacy terms are unverified. This site has no merchandise checkout, cart, account, or payment processing. No product links are active.
          </p>
        </section>
        <section id="support-portfolio-audit-card" aria-labelledby="support-evidence-title">
          <h2 id="support-evidence-title">Engineering evidence, not a commercial thesis</h2>
          <p>The 17 December 2026 portfolio test-count audit reports selected isolated test-suite executions. These counts are supporting engineering evidence only; they do not establish unique coverage, model accuracy, or commercial readiness.</p>
          <nav className="support-project-links" aria-label="Read supporting research">
            <a href={`${evidencePageUrl}#portfolio-test-count-audit`}>Read the portfolio audit</a>
              <a href={`${evidencePageUrl}#december-20-public-portal-consolidation-v0-2`}>Read the latest dated checkpoint</a>
            <a href={mathReferenceUrl}>Inspect the math guide</a>
            <a href={`${labsPageUrl}#benchmark-lab`}>Open the Device Lab</a>
          </nav>
        </section>
        <aside className="portal-support-contact-note" role="note">
          <p><strong>Contact:</strong> No contact details are supplied on this page. Use only channels published in a verified project source; no address or payment link is invented here.</p>
        </aside>
      </main>
      <RouteFooter currentPage="support" />
    </div>
  );
}

function HomeG4loCalculatorGate() {
  const { language } = useAccessibilityPreferences();
  const [loaded, setLoaded] = useState(false);
  const placeholderRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const target = placeholderRef.current;
    if (!target || loaded) return;
    if (typeof IntersectionObserver === "undefined") {
      setLoaded(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setLoaded(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [loaded]);

  if (loaded) {
    return (
      <Suspense fallback={<div className="lab-load-placeholder" role="status">Loading the geometry exercise…</div>}>
        <HomeG4loGeometryCalculator />
      </Suspense>
    );
  }

  return (
    <section
      ref={placeholderRef}
      id="g4lo-math"
      tabIndex={-1}
      lang={language}
      className="mx-auto my-10 max-w-[1120px] scroll-mt-24 px-5 md:px-12"
      aria-labelledby="home-g4lo-placeholder-title"
      data-testid="home-g4lo-placeholder"
    >
      <div className="rounded-sm border border-morgan-coral/60 bg-morgan-page p-5 sm:p-7">
        <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-coral">G4LO · independent geometry check</p>
        <h2 id="home-g4lo-placeholder-title" className="mt-2 font-editorial text-3xl sm:text-4xl">Try the 3–4–5 example</h2>
        <p className="mt-3 max-w-3xl text-base leading-7 text-morgan-muted">
          Move 3 meters horizontally and 4 meters vertically from the fixed origin. The independent Euclidean displacement is 5 meters; the normalized six-coordinate denominator is 5 and unitless in this fixture. When you scroll here, the editable calculator loads. The remaining G4LO formula is not defined by this example.
        </p>
      </div>
    </section>
  );
}

const ablationHypotheses = [
  {
    id: "H001",
    title: "Decoupled Triangle",
    hypothesis: "Separating model proposals from independent MathCore checks can reduce incorrect accepted answers while keeping correct rejection within a preregistered limit.",
    nullHypothesis: "Independent validation does not improve the preregistered correctness and rejection trade-off.",
    falsification: "A preregistered hard stop fires, or the candidate misses any required correctness or rejection threshold.",
  },
  {
    id: "H002",
    title: "Battery is Truth",
    hypothesis: "A controlled physical-device study can use a direct internal-battery energy measure to assess device energy cost more reliably than USB input energy or surface temperature.",
    nullHypothesis: "The proposed internal-battery measure is unavailable, too noisy, or does not add useful information under the device protocol.",
    falsification: "The measure cannot be collected reproducibly or fails its preregistered agreement and repeatability criteria.",
  },
  {
    id: "H003",
    title: "Rule of 11",
    hypothesis: "A fixed Seed 55 plus deterministically selected median and low seeds from immutable 11-seed records can screen interventions more safely than a single-seed decision.",
    nullHypothesis: "The three-seed gate does not reliably detect regressions or distinguish candidate improvements in its preregistered tests.",
    falsification: "A synthetic counterexample bypasses STOP precedence, or a later locked evaluation fails its preregistered gate.",
  },
  {
    id: "H004",
    title: "Intelligent Abstention",
    hypothesis: "A preregistered abstention policy can reduce incorrect accepted answers without an unacceptable increase in unnecessary abstention or correct-answer rejection.",
    nullHypothesis: "The policy does not reduce incorrect acceptance without exceeding preregistered abstention and rejection limits.",
    falsification: "Any preregistered primary metric or hard-stop criterion fails on the locked evaluation.",
  },
  {
    id: "H005",
    title: "Direct UTF-8 versus BPE",
    hypothesis: "Under matched data, evaluation, parameter, training, runtime, and quantization budgets, direct UTF-8 may offer a better task-quality/resource trade-off than BPE.",
    nullHypothesis: "Direct UTF-8 does not improve the preregistered task-quality/resource trade-off over the matched BPE control.",
    falsification: "A matched comparison fails its preregistered quality or resource threshold, or violates a controlled condition.",
  },
] as const;

function ResearchPage() {
  const { language } = useAccessibilityPreferences();
  const text = siteRouteCopy[language];
  const isResearchRoadmap = normalizeRoutePath(window.location.pathname) === "/research";
  const languageScope = isResearchRoadmap ? text.researchLanguageScope : text.evidenceLanguageScope;
  useEffect(() => {
    const path = normalizeRoutePath(window.location.pathname);
    setPageMetadata(path === "/research" ? "/research/" : "/evidence/");
  }, []);

  return (
    <div id="top" className="archon-site min-h-[100dvh] bg-morgan-page text-morgan-ink">
      <a href="#main" className="sr-only z-50 rounded bg-morgan-blue px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        {text.skip}
      </a>
      <RouteHeader currentPage="evidence" />
      <main id="main" tabIndex={-1} lang="en">
        <section lang={language} className="mx-auto max-w-[1120px] px-5 pb-5 pt-6 md:px-12" aria-labelledby="research-page-title">
          <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">{text.evidenceEyebrow}</p>
          <h1 id="research-page-title" className="portal-page-title mt-2 max-w-[20ch]">
            {text.evidenceTitle}
          </h1>
          <p className="mt-2 text-xl font-semibold text-morgan-cyan">{text.evidenceSubtitle}</p>
          <p className="mt-3 max-w-3xl leading-7 text-morgan-muted">{text.evidenceIntro}</p>
          {isResearchRoadmap ? (
            <div
              className="mt-5 border border-morgan-line bg-morgan-panel p-4 sm:p-5"
              data-testid="research-sufficiency-thesis"
            >
              <h2
                id="research-sufficiency-thesis-question"
                className="max-w-[34ch] text-xl font-bold leading-tight text-morgan-cyan sm:text-2xl"
                data-testid="research-thesis-question"
              >
                {text.researchThesisQuestion}
              </h2>
              <p className="mt-3 max-w-4xl leading-7 text-morgan-muted" data-testid="research-thesis-body">
                {text.researchThesisBody}
              </p>
              <p className="mt-3 max-w-4xl leading-7 text-morgan-muted" data-testid="research-thesis-status">
                {text.researchThesisStatus}
              </p>
              <p className="mt-3 max-w-4xl text-sm leading-6 text-morgan-muted" data-testid="research-thesis-uses">
                {text.researchThesisUses}
              </p>
              <p className="mt-3 max-w-4xl text-sm leading-6 text-morgan-muted">
                {text.researchThesisEfficiencyNote}{" "}
                <a
                  className="inline-flex min-h-11 items-center font-semibold text-morgan-cyan underline underline-offset-4"
                  href={`${mathReferenceUrl}#efficiency-standard`}
                  data-testid="research-thesis-efficiency-link"
                >
                  {text.researchThesisEfficiencyLink}
                </a>
              </p>
            </div>
          ) : null}
        </section>
        <R3Record page={isResearchRoadmap ? "research" : "evidence"} language={language} base={import.meta.env.BASE_URL} />
        <section
          lang={language}
          className="mx-auto max-w-[1120px] px-5 pb-5 md:px-12"
          aria-labelledby="december-29-reader-summary-title"
          data-testid="localized-december-29-summary"
        >
          <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
            {text.december29Checkpoint}
          </p>
          <h2 id="december-29-reader-summary-title" className="text-lg font-semibold text-morgan-cyan">
            {text.december29SummaryHeading}
          </h2>
          <p className="mt-2 max-w-3xl leading-7 text-morgan-muted">
            {isResearchRoadmap ? text.december29ResearchSummary : text.december29EvidenceSummary}
          </p>
        </section>
        {language !== "en-US" ? (
          <section lang={language} className="mx-auto max-w-[1120px] px-5 pb-5 md:px-12" aria-label={languageScope}>
            <p className="border-l-2 border-morgan-yellow bg-morgan-panel p-3 text-sm leading-6 text-morgan-muted">
              {languageScope}
            </p>
          </section>
        ) : null}
        {isResearchRoadmap ? <December29ResearchStatus /> : <December29EvidenceRecord />}
        {isResearchRoadmap ? <DecemberResearchStatus /> : <DecemberEvidenceRecord />}
        <ResearchReviewArchive />
        <section
          id="december-20-public-portal-consolidation-v0-2"
          className="mx-auto mb-5 max-w-[1120px] scroll-mt-24 px-5 md:px-12"
          aria-labelledby="december-20-public-portal-consolidation-v0-2-title"
          data-testid="december-20-public-portal-consolidation-v0-2"
        >
          <div className="border border-morgan-line bg-morgan-panel p-4 sm:p-6">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              20 December 2026 · mobile-first public portal consolidation v0.2
            </p>
            <h2 id="december-20-public-portal-consolidation-v0-2-title" className="mt-2 text-xl font-bold sm:text-2xl">
              The research portal now fits its evidence to the visitor’s screen and reading needs
            </h2>
            <p className="mt-3 max-w-4xl leading-7 text-morgan-muted">
              At 390 CSS pixels wide, the measured homepage height changed from
              28,681 to 4,385 pixels (84.7% lower). At 1,280 CSS pixels it
              changed from 16,792 to 2,869 pixels (82.9% lower). These browser
              layout measurements are not physical-phone measurements.
            </p>
            <p className="mt-2 max-w-4xl leading-7 text-morgan-muted">
              The calculation is <code>(baseline − current) ÷ baseline × 100</code>.
              For 390px: <code>(28,681 − 4,385) ÷ 28,681 × 100 = 84.7%</code>,
              rounded to one decimal place. Other viewport heights and the
              route-by-route results are in the verification record.
            </p>
            <p className="mt-2 max-w-4xl leading-7 text-morgan-muted">
              The portal uses system fonts, larger mobile text, consistent route
              navigation, safe wrapping, and the existing accessibility
              preferences. Evidence, tools, learning material, and sponsorship
              remain readable without JavaScript. Scientific history, benchmark
              values, model behavior, and offline limits remain unchanged.
            </p>
            <p className="mt-2 max-w-4xl leading-7 text-morgan-muted">
              No model training, inference evaluation, or held-out access
              occurred. Physical iPhone behavior, battery, energy, and thermal
              measurements remain unknown.
            </p>
            <details className="mt-4 border-t border-morgan-line pt-3">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
                Open verification data, limitations, and related routes
              </summary>
              <div className="pt-2 text-sm leading-6 text-morgan-muted">
                <p>
                  The verification record covers eight public routes at
                  320, 375, 390, 430, 768, and 1,280 CSS pixels, plus 844 × 390
                  landscape. It records JavaScript-disabled checks, theme
                  preferences, offline-shell behavior, and the exact rendered
                  measurements. It does not claim physical-device acceptance.
                </p>
                <p className="mt-2">
                  <a className="text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}data/2026-12-20-public-portal-consolidation-v0.2.json`}>
                    Read the public verification record
                  </a>
                  {" · "}
                  <a className="text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}data/2026-12-20-public-portal-consolidation-v0.2.sha256`}>
                    Check its SHA-256
                  </a>
                </p>
                <p className="mt-2">
                  Continue to <a className="text-morgan-cyan underline underline-offset-4" href={learnPageUrl}>Learn</a>,
                  {" "}<a className="text-morgan-cyan underline underline-offset-4" href={mathReferenceUrl}>Math</a>,
                  or <a className="text-morgan-cyan underline underline-offset-4" href={supportPageUrl}>Support the Project</a>.
                </p>
              </div>
            </details>
          </div>
        </section>
        <details className="portal-section-disclosure mx-auto max-w-[1120px] px-5 md:px-12">
          <summary>
            <h2>20 December runtime, 19 December research, and correctness records</h2>
          </summary>
          <div className="px-4 pb-4 sm:px-6">
            <RuntimeOverheadCheckpoint />
            <QuantumNeedleCheckpoint />
            <MicroCorrectnessProposal />
          </div>
        </details>
        <nav
          className="mx-auto max-w-[1120px] px-5 pb-5 md:px-12"
          aria-label="Dated evidence index, newest first"
          data-testid="dated-evidence-index"
        >
          <div className="border border-morgan-line bg-morgan-panel p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-morgan-yellow">{text.latestCheckpoints}</h2>
            <ol className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href={isResearchRoadmap ? `${evidencePageUrl}#december-30-evidence` : "#december-30-evidence"}>30 Dec · R3 seed 55</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href={isResearchRoadmap ? `${evidencePageUrl}#december-29-evidence` : "#december-29-evidence"}>29 Dec · EWC, rollback, and Pareto review</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href={isResearchRoadmap ? `${evidencePageUrl}#december-28-evidence` : "#december-28-evidence"}>28 Dec · Documentation and execution status</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href={isResearchRoadmap ? `${evidencePageUrl}#december-27-engineering-evidence` : "#december-27-engineering-evidence"}>27 Dec · Merged engineering and offline evidence</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#december-2026-research-review">24 Dec · December research review</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#portal-readability-stabilization-2026-12-22">22 Dec · Evidence readability and responsive verification</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#december-20-public-portal-consolidation-v0-2">20 Dec · Public portal consolidation v0.2</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#december-20-runtime-overhead">20 Dec · Runtime overhead and synthetic accounting</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#december-19-research-and-testing">19 Dec · Quantum Needle research checkpoint</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#archon-micro-correctness-tuning-2026-12-19">19 Dec · Archon Micro correctness proposal</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#portal-production-polish-2026-12-18">18 Dec · Portal production-polish audit</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#portfolio-test-count-audit">17 Dec · Portfolio test-count audit</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#december-16-correctness-audit">16 Dec · Correctness audit</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#current-research-plan">15 Dec · Consolidation</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#ablation-engine-2026-12-14">14 Dec · Ablation draft</a></li>
              <li><a className="min-h-11 inline-flex items-center text-morgan-cyan underline underline-offset-4" href="#december-13-validation">13 Dec · Frozen validation</a></li>
            </ol>
            <details id="dated-checkpoint-index" className="mt-3 border-t border-morgan-line pt-2">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
                {text.allCheckpoints}
              </summary>
              <ol className="grid gap-x-5 gap-y-1 pt-2 text-sm sm:grid-cols-2">
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={isResearchRoadmap ? `${evidencePageUrl}#december-30-evidence` : "#december-30-evidence"}>30 Dec · R3 seed 55</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={isResearchRoadmap ? `${evidencePageUrl}#december-29-evidence` : "#december-29-evidence"}>29 Dec · EWC, rollback, and Pareto review</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={isResearchRoadmap ? `${evidencePageUrl}#december-28-evidence` : "#december-28-evidence"}>28 Dec · Documentation and execution status</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={isResearchRoadmap ? `${evidencePageUrl}#december-27-engineering-evidence` : "#december-27-engineering-evidence"}>27 Dec · Merged engineering and offline evidence</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#december-2026-research-review">24 Dec · December research review</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#portal-readability-stabilization-2026-12-22">22 Dec · Evidence readability and responsive verification</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#december-20-public-portal-consolidation-v0-2">20 Dec · Public portal consolidation v0.2</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#december-20-runtime-overhead">20 Dec · Runtime overhead and synthetic accounting</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#december-19-research-and-testing">19 Dec · Quantum Needle research checkpoint</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#archon-micro-correctness-tuning-2026-12-19">19 Dec · Archon Micro correctness proposal</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#portal-production-polish-2026-12-18">18 Dec · Portal production-polish audit</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#portal-presentation-2026-12-17">17 Dec · Portal presentation</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#portfolio-test-count-audit">17 Dec · Portfolio test-count audit</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#december-16-benchmark-canary">16 Dec · Benchmark canaries</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#december-16-correctness-audit">16 Dec · Correctness audit</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#current-research-plan">15 Dec · Consolidation checkpoint</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#ablation-engine-2026-12-14">14 Dec · Ablation Engine</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#december-13-validation">13 Dec · Frozen 11-seed validation</a></li>
                <li id="december-12-ragged-cpu-reference"><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${labsPageUrl}#ragged-bench`}>12 Dec · Ragged CPU reference</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#offline-phone-slice-01">8 Dec · One Triangle phone slice</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#direct-utf8-postmortem">8 Dec · Direct UTF-8 evidence</a></li>
                <li>
                  <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#int4-research-checkpoint">
                    8 Dec · INT4 storage hypothesis
                  </a>
                </li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#december-7-completeness">7 Dec · Traceability checklist</a></li>
                <li><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#december-6-release-audit">6 Dec · Historical release audit</a></li>
                <li id="historical-baseline"><a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${labsPageUrl}#historical-baseline`}>4 Dec · BPE host baseline</a></li>
              </ol>
            </details>
          </div>
        </nav>
        <details
          className="portal-section-disclosure mx-auto max-w-[1120px] px-5 md:px-12"
        >
          <summary>
            <h2>Earlier dated checkpoints, source records, and research methods</h2>
          </summary>
          <div className="px-4 pb-4 sm:px-6">
        <section
          id="portal-readability-stabilization-2026-12-22"
          className="mx-auto mb-5 max-w-[1120px] scroll-mt-24 border border-morgan-line bg-morgan-panel px-5 py-4 md:px-12"
          aria-labelledby="portal-readability-stabilization-title"
        >
          <p className="font-code text-xs text-morgan-yellow">22 December 2026 · workspace preview</p>
          <h2 id="portal-readability-stabilization-title" className="mt-2 text-2xl font-bold">
            Evidence-link contrast and responsive verification
          </h2>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">
            Expanded Evidence links now follow the existing theme palette. The headless Chromium audit sampled 2,070 rendered color pairs across eight routes and six theme/contrast combinations; all met WCAG AA, with a 6.95:1 lowest sampled ratio. The expanded Evidence links measured at least 9.19:1 in the tested themes.
          </p>
          <p className="mt-2 text-sm leading-6 text-morgan-muted">
            The responsive checks passed 72 route/viewport overflow states, 96 empty-heading checks, 48 no-JavaScript route/theme states, six direct deep links, eight keyboard menu cycles, and both Labs skip-link paths. The full report lists viewports, page heights, commands, build identity, and limits.
          </p>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}data/2026-12-22-portal-readability-stabilization.html`}>Read the full verification record</a>
            <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}data/2026-12-22-portal-readability-stabilization.sha256`}>Verify its SHA-256 manifest</a>
          </p>
          <p className="mt-2 text-xs leading-5 text-morgan-muted">
            Preview only: no AMC training, website model demo, or network weight download ran; no push or publication occurred. Physical iPhone, VoiceOver, actual browser zoom, and offline cold-start checks remain unverified.
          </p>
        </section>
        <section
          id="accessibility-design-system-2026-12-21"
          className="mx-auto mb-5 max-w-[1120px] scroll-mt-24 border border-morgan-line bg-morgan-panel px-5 py-4 md:px-12"
          aria-labelledby="accessibility-design-system-title"
        >
          <p className="font-code text-xs text-morgan-yellow">21 December 2026 · v0.2.1 · workspace preview</p>
          <h2 id="accessibility-design-system-title" className="mt-2 text-2xl font-bold">
            Shared theme, navigation, and contrast corrections
          </h2>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">
            The homepage disclaimer and Device Lab section navigation use theme-aware colors. Public routes share active navigation, static footer links, accessible settings, and generated build identity. The repeated homepage status kicker was removed; the fuller research caveat and its specific limitations remain.
          </p>
          <p className="mt-3 text-sm leading-6 text-morgan-muted">
            In a headless browser, 1,938 sampled text/color pairs met the WCAG AA 4.5:1 threshold across Light / Day, Dark / Low-glare, and Red relief, with standard and high-contrast preferences. These are sampled computed-color checks, not a full-page certification. Browser checks covered eight routes, 56 viewport states with no overflow above the 1 CSS-pixel rounding tolerance, no-JavaScript reading, active-route labels, mobile hit areas, and keyboard focus. Physical iPhone and VoiceOver testing were not performed.
          </p>
          <details className="mt-3 border-t border-morgan-line pt-3">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
              Show exact tests, build identity, screenshots, and limits
            </summary>
            <div className="pt-2 text-sm leading-6 text-morgan-muted">
              <ul className="list-disc space-y-2 pl-6">
                <li>1938 sampled contrast pairs across eight public route paths, including the legacy <code>/research/</code> alias. Every sampled pair passed 4.5:1 in all three themes and both contrast settings.</li>
                <li>56 route/viewport checks across 320, 375, 390, 430, 768, and 1280 CSS-pixel widths plus 844 × 390 landscape; no overflow above the 1 CSS-pixel rounding tolerance.</li>
                <li>Homepage document height measured 4,404 CSS px at 390 × 844 and 2,902 CSS px at 1280 × 900. The previous checkpoint recorded 4,385 and 2,869 px on a different build, so this is not treated as a controlled before/after comparison.</li>
                <li>96 empty-heading checks, 48 no-JavaScript theme-route states, 16 mobile Aa Access/footer Learn hit-area checks, and six menu/theme keyboard-preference checks passed.</li>
                <li>The new dated Evidence checkpoint deep link scrolled to its target with JavaScript enabled and disabled under reduced-motion settings.</li>
                <li>The generated footer exposes the full source commit SHA and a link to current build metadata. It reads generated build information; it does not hard-code a source SHA.</li>
                <li>Four final-preview screenshots and their SHA-256 values are listed in the structured record and external manifest.</li>
                <li><code>pnpm --filter @workspace/archon-site run test:pwa</code> did not reach offline checks: its existing driver timed out waiting for the removed <code>journey-stage-navigation</code> selector. PWA/offline behavior remains unverified by that suite.</li>
              </ul>
              <p className="mt-3">
                <a className="text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}data/2026-12-21-accessibility-design-system-v0.2.1.json`}>Open structured verification data</a>
                {" · "}
                <a className="text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}data/2026-12-21-accessibility-design-system-v0.2.1.sha256`}>Verify the evidence SHA-256 manifest</a>
                {" · "}
                <a className="text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}build-info.json`}>Read current generated build identity</a>
              </p>
              <p className="mt-2">
                No model, inference, training, benchmark values, privacy behavior, or offline implementation changed. No push, merge, or deployment occurred because the PWA suite did not pass. The browser preview is not the public production site.
              </p>
            </div>
          </details>
        </section>
        <details
          id="portal-production-polish-2026-12-18"
          className="mx-auto mb-5 max-w-[1120px] scroll-mt-24 border border-morgan-line bg-morgan-panel px-5 py-3 md:px-12"
        >
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
            18 December · Portal production-polish audit
          </summary>
          <p className="pt-2 text-sm leading-6 text-morgan-muted">
            This presentation and navigation audit checks internal links,
            direct hashes, responsive layout, local-only search, service-worker
            assets, and route metadata. It does not change model results,
            training, weights, or historical evidence.
          </p>
          <p className="pt-2 text-sm leading-6 text-morgan-muted">
            The comparison is the older live production snapshot versus this
            workspace build, not a same-build causal benchmark. At 390 × 844,
            scroll heights (production → workspace) are Home 16,992 → 17,069 px,
            Evidence 52,837 → 53,756 px, Labs 43,654 → 43,731 px, and Math
            33,136 → 33,229 px. None overflowed horizontally at 390 px or
            1,440 px.
          </p>
          <ul className="pt-2 text-sm leading-6 text-morgan-muted">
            <li>
              Exact same-origin transfer and script-byte comparisons are listed
              in the linked manifest.
            </li>
            <li>
              373 links across five preserved routes yielded 179 internal hash
              links checked and zero unresolved targets. The browser-local
              search indexes public page text only. Offline navigation and an
              eight-result search succeeded from the cached index; exact index
              size and entry count are in the linked manifest.
            </li>
            <li>
              Production network capture saw fonts.googleapis.com,
              fonts.gstatic.com, i.replit.com, and replit-cdn.com. None appear
              in application source; the preview made no third-party requests.
              This does not establish zero third-party requests in production.
            </li>
            <li>
              The typecheck and builds passed. The canonical test command still
              fails on old copy/order/formula assertions; seven isolated site
              checks passed and five failed on those assertions. The dated
              checkpoint records the exact commands and outcomes. No training,
              held-out access, push, or deployment occurred.
            </li>
          </ul>
          <p className="pt-2 text-sm">
            <a className="text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}data/2026-12-18-portal-polish-manifest.json`}>
              Open the audit manifest and source hashes
            </a>
          </p>
        </details>
        <details
          id="portal-presentation-2026-12-17"
          className="mx-auto mb-5 max-w-[1120px] scroll-mt-24 border border-morgan-line bg-morgan-panel px-5 py-3 md:px-12"
        >
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">
            17 December · Portal presentation and route audit
          </summary>
          <p className="pt-2 text-sm leading-6 text-morgan-muted">
            This checkpoint verifies internal links, direct hashes, mobile layout,
            search, offline assets, and route metadata. It is a presentation and
            navigation audit, not a model or benchmark result. The detailed
            record is in the dated developer checkpoint linked below.
          </p>
          <p className="pt-2 text-sm">
            <a className="text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}data/2026-12-17-portal-polish-manifest.json`}>
              Read the checkpoint and verify its artifact hashes
            </a>
          </p>
        </details>
        <section
          id="portfolio-test-count-audit"
          className="mx-auto max-w-[1120px] px-5 pb-6 md:px-12"
          aria-labelledby="portfolio-test-count-audit-title"
          data-testid="portfolio-test-count-audit"
        >
          <div className="rounded-sm border border-morgan-yellow/70 bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              17 December 2026 UTC · selected isolated test runs
            </p>
            <h2 id="portfolio-test-count-audit-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              Cross-repository test-count audit
            </h2>
            <p className="mt-3 max-w-4xl leading-7 text-morgan-muted">
              <strong className="text-morgan-ink">1,923 / 1,925 executed cases passed (99.90% executed pass rate).</strong>{" "}
              The selected G4LO, Morgan Wizard Life, and Archon runs found
              1,929 discovered cases: 2 failed, 3 skipped, and 1 todo.
            </p>
            <p className="mt-2 max-w-4xl leading-7 text-morgan-muted">
              This is a portfolio total, not an Archon-only count; the selected
              Archon run contributed 271 passes. These are test-run counts, not
              unique coverage. They do not measure model accuracy or establish
              commercial readiness, production reliability, or investment
              merit. Related tests may overlap.
            </p>
            <p className="mt-2 max-w-4xl leading-7 text-morgan-muted">
              Audit date: 17 December 2026 UTC. The saved record has an exact
              Archon run window of 15:34:08–15:34:53 UTC. Individual G4LO and
              Morgan run timestamps were not recorded.
            </p>
            <details
              id="portfolio-test-count-details"
              className="mt-4 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted"
              data-testid="portfolio-test-count-details"
            >
              <summary className="cursor-pointer font-semibold text-morgan-ink">
                Selected runs, snapshot IDs, commands, and limitations
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <article className="border border-morgan-line bg-morgan-panel p-4">
                  <h3 className="font-semibold text-morgan-ink">G4LO · passed with failures</h3>
                  <p className="mt-2">
                    <strong>878 passed, 2 failed.</strong> Snapshot: <code>main</code>,
                    commit <code>5cea67734f940779f40ed17fc298962d3c7210b7</code>.
                    <code>npm test -- --passWithNoTests</code> stopped in its
                    dependency pretest: 5 of 7 checks passed; 2 failed because
                    <code>expo/package.json</code> and <code>xcode</code> were missing.
                    The separate <code>npx vitest run -c vitest.web.config.ts --passWithNoTests</code>
                    passed 873/873 cases.
                  </p>
                  <p className="mt-2">
                    The local run used Node <code>v24.24.0</code> and npm
                    <code>11.21.3</code>; CI used Node <code>20.x</code> and failed
                    at Code Rot lint. Type lint, Vitest, and web-isolation steps
                    were skipped in that CI run.
                  </p>
                </article>
                <article className="border border-morgan-line bg-morgan-panel p-4">
                  <h3 className="font-semibold text-morgan-ink">Morgan Wizard Life · passed with todo</h3>
                  <p className="mt-2">
                    <strong>774 passed, 1 todo.</strong> Snapshot: <code>main</code>,
                    commit <code>6fc97e52e682e434fbab475da0b8b89156a38e2e</code>.
                    <code>pnpm run verify</code> completed ESLint, TypeScript,
                    Vitest, and Vite build. No GitHub Actions workflow was found
                    at the audited snapshot.
                  </p>
                </article>
                <article className="border border-morgan-line bg-morgan-panel p-4 sm:col-span-2">
                  <h3 className="font-semibold text-morgan-ink">Archon · passed with skips</h3>
                  <p className="mt-2">
                    <strong>271 passed, 3 skipped.</strong> <code>pnpm run test</code>
                    ran on the dirty workspace snapshot
                    <code>e6a55ef1559cc11f154dec30aaa811f5046958d3</code>, reproduced
                    in an isolated checkout. One inference case needed manually
                    exported public BPE files; two Python cases needed private
                    workspace model artifacts.
                  </p>
                  <p className="mt-2">
                    At audit time GitHub <code>main</code> was
                    <code>32a6939f550fa3fd534b783ce7c9dc12a63f3601</code>, 12 commits
                    behind the tested workspace snapshot. The audit did not test
                    that older GitHub snapshot or the published website.
                  </p>
                </article>
              </div>
              <p className="mt-3">
                <strong>Arithmetic:</strong> <code>878 + 774 + 271 = 1,923</code>
                {" "}passes; <code>1,923 / 1,925 × 100 = 99.8961…%</code>, rounded to
                <strong> 99.90%</strong>. Discovered includes skipped and todo
                cases; executed excludes both.
              </p>
              <p className="mt-2">
                <strong>Integrity:</strong> the saved Markdown report and
                structured JSON matched the original SHA-256 manifest before
                this summary was added. The original audit records remain
                unchanged; the public JSON is a sanitized aggregate derivative.
                The original manifest omits its own hash.
              </p>
              <p className="mt-2">
                <strong>Scope:</strong> these selected runs are supporting
                engineering evidence only. They do not establish unique test
                coverage, Archon model quality, safety, generalization,
                commercial readiness, or the state of the published deployment.
                G4LO and Morgan source links, private source files, and private
                CI links are not included.
              </p>
            </details>
            <p className="mt-3 text-sm">
              <a
                className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
                href={`${import.meta.env.BASE_URL}evidence/data/2026-12-17-portfolio-test-audit-summary.json`}
              >
                Review the sanitized aggregate JSON and source hashes
              </a>
            </p>
            <p className="mt-3 border-l-4 border-morgan-yellow bg-morgan-page p-3 text-sm font-semibold leading-6 text-morgan-ink">
              Private repository links and source files are omitted. This is a
              dated audit of selected snapshots, not a current production test report.
            </p>
          </div>
        </section>
        <section
          id="show-your-work-standard"
          className="mx-auto max-w-[1120px] px-5 pb-6 md:px-12"
          aria-labelledby="show-your-work-standard-title"
          data-testid="show-your-work-standard"
        >
          <div className="rounded-sm border border-morgan-cyan/60 bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-cyan">
              Evidence contract · applied retrospectively
            </p>
            <h2 id="show-your-work-standard-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              Show your work
            </h2>
            <p className="mt-3 max-w-4xl leading-7 text-morgan-muted">
              Every Archon change must state the original problem, hypothesis,
              exact method, worked example, shapes and units, reference and
              changed code, test commands and counts, expected versus measured
              results, failures, limits, build identity, and artifact hashes.
              Missing measurements stay N/A. Raw model outputs stay separate
              from MathCore and ProofGate dispositions; “not invoked” is not
              “rejected”.
            </p>
            <ul className="mt-4 grid gap-3 text-sm leading-6 text-morgan-muted sm:grid-cols-2">
              <li className="border border-morgan-line bg-morgan-page p-3">
                Use existing Evidence, Labs, Math, and dated artifacts. Do not
                add another evidence engine.
              </li>
              <li className="border border-morgan-line bg-morgan-page p-3">
                Before future claims, require matched controls, explicit
                acceptance tests, and provenance for UTF-8 learning, patches,
                ragged INT8, WebGPU, and model cartridges.
              </li>
            </ul>
            <details
              id="show-work-correctness"
              className="mt-4 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted"
              data-testid="show-work-correctness"
            >
              <summary className="cursor-pointer font-semibold text-morgan-ink">
                77/100 raw agreement is not 0/100 answer accuracy
              </summary>
              <p className="mt-3">
                <strong>Problem and audit question:</strong> determine whether
                the 0/100 diagnostic result came from answer extraction or
                model behavior. This was a retrospective question, not a
                preregistered hypothesis. NFKC-normalizes and case-folds, trims
                edges, removes leading/trailing non-word characters and
                underscores, then collapses whitespace. The scorer uses
                <code> exact(s,e) = 1 iff Decimal(N(raw)) == Decimal(N(expected))</code>;
                if Decimal parsing fails, it compares normalized full strings.
                It never extracts a numeric span.
              </p>
              <p className="mt-2">
                <strong>Worked examples:</strong> expected <code>5</code> with
                raw <code>5</code> passes; raw <code>answer: 5</code> fails.
                In trace <code>g4lo-01</code>, the prompt is 42 UTF-8 bytes and
                39 BPE IDs. At the first generation step, the 320-logit vector
                ranks token 275 (<code>ed </code>, 9.6087) over token 97
                (<code>a</code>, 9.4607); the margin is
                <code>9.6087 - 9.4607 = 0.1480</code>. The first piece then
                repeats to the 16-token cap.
              </p>
              <p className="mt-2">
                <strong>Observed versus expected:</strong> 77/100 raw F32 /
                INT8-stored completions agreed, but each scored 0/100 against
                the independent expected-answer fixtures; block-only INT8 also
                scored 0/100. No numeric span appeared in 100/100 F32 and
                100/100 INT8-stored outputs. The block-only span count was not
                separately measured. The cause of the model failure remains
                unknown.
              </p>
              <p className="mt-2">
                <strong>Shapes and units:</strong> prompt <code>[42]</code>
                bytes, input <code>[1,39]</code> token IDs, each step
                <code>[1,1,320]</code> dimensionless logits, output
                <code>[0..16]</code> token IDs and raw UTF-8 text. The ten-case
                trace preserves bytes, token IDs, top-three logits, raw outputs,
                and scores. This verifier calls neither MathCore nor ProofGate;
                both dispositions are “not invoked”.
              </p>
              <p className="mt-2">
                <strong>Reference paths:</strong>{" "}
                <code>archon/verify_public_bpe_bundles.py</code>,{" "}
                <code>archon/trace_dec16_correctness_failures.py</code>, and{" "}
                <code>lib/archon-inference/src/browser/runtime.ts</code>.
                Commands:{" "}
                <code>./.pythonlibs/bin/python -m archon.verify_public_bpe_bundles --json-out /tmp/archon-dec16-correctness-rerun.json</code>
                (100 prompts) and{" "}
                <code>./.pythonlibs/bin/python -m archon.trace_dec16_correctness_failures</code>
                (10 traces), both passed. The scorer emits no unit-test count.
                The 4 December 19/20 is raw agreement; the frozen direct UTF-8
                395/528 is another model and split.
              </p>
              <p className="mt-2">
                <strong>Provenance:</strong> source checkpoint{" "}
                <code>ffedccf091ec</code>, preview{" "}
                <code>ffedccf091ec-clean</code>. Trace SHA-256{" "}
                <code>de37d523cee437c7c19b9e352329ded167d757a443cf181675e64f191a8724d0</code>;
                the 100-prompt audit SHA-256 is{" "}
                <code>1250efb92fbbf038ec558a760578a5bb69b576db1c825615cda1eaee263e9c05</code>.
              </p>
              <p className="mt-2">
                <a className="text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}evidence/data/2026-12-16-ten-case-correctness-trace.json`}>
                  Open raw trace and intermediate logits
                </a>
              </p>
            </details>
            <details
              id="show-work-rollback"
              className="mt-3 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted"
              data-testid="show-work-rollback"
            >
              <summary className="cursor-pointer font-semibold text-morgan-ink">
                Offline rollback: the test driver missed an inactive tab
              </summary>
              <p className="mt-3">
                <strong>Problem and hypothesis:</strong> the offline suite
                timed out while rolling back an 8/16-token patch. The driver
                hypothesis was that it sent pointer input to a newly created,
                inactive browser target; instrumentation recorded zero clicks
                before the fix. A retry after target activation alone still
                failed with zero clicks, so that explanation was incomplete.
              </p>
              <p className="mt-2">
                <strong>Expected transition:</strong> cap
                <code>8/16 tokens → 16/16 tokens</code>, active patch
                <code>none</code>. The final driver activates and brings the
                CDP target to front, waits for document focus, scrolls
                immediately, checks the button hit target, and waits for the
                click event and worker idle boundary. The PWA suite passed with
                one delivered click. Both raw outputs were{" "}
                <code>ed ed ed ed ed ed ed ed ed ed ed ed ed ed ed ed </code>
                (16 tokens); after removing only browser-timing text, they
                matched their online baseline completions. The event journal
                says “Returned to baseline”.
              </p>
              <p className="mt-2">
                <strong>Changed and reference paths:</strong>{" "}
                <code>artifacts/archon-site/scripts/test-pwa-preview.mjs</code>
                changed; runtime behavior remains in{" "}
                <code>artifacts/archon-site/src/components/dynamic-patching-lab.tsx</code>.
                Test: <code>pnpm --filter @workspace/archon-site run test:pwa</code>
                passed across 16 route/viewport/script configurations plus
                online/offline model and rollback flows. The runner does not
                report an aggregate assertion count. No application cap or
                rollback rule changed; no MathCore or ProofGate disposition
                applies.
              </p>
            </details>
            <details
              id="show-work-canaries"
              className="mt-3 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted"
              data-testid="show-work-canaries"
            >
              <summary className="cursor-pointer font-semibold text-morgan-ink">
                Synthetic gate canaries test decisions, not science
              </summary>
              <p className="mt-3">
                <strong>Rules:</strong>{" "}
                <code>STOP</code> if <code>known_violation_count &gt; 0</code>;
                synthetic <code>UNLOCK</code> requires{" "}
                <code>quality_improvement &gt;= 1</code> and zero violations,
                with integrity and budgets satisfied; otherwise iterate or
                stop under the remaining checks. Precedence is{" "}
                <code>STOP &gt; UNLOCK &gt; ITERATE</code>.
              </p>
              <p className="mt-2">
                <strong>Worked example:</strong>{" "}
                <code>{`{quality_improvement: 1, known_violation_count: 1}`}</code>
                returns <code>STOP-KNOWN-VIOLATION</code>, with execution
                authorization false. These are synthetic gate values, not
                scientific units. The source JSON's zero energy / zero training
                entries are synthetic fixture inputs, not measurements; actual
                joules, training, memory, and wall time remain N/A.
              </p>
              <p className="mt-2">
                <strong>Observed:</strong> PASS→UNLOCK, insufficient
                improvement→ITERATE, violation→STOP, conflict→STOP, missing
                metric→ITERATE, and missing budget measurement→ITERATE. The
                30 ablation engine/canary tests passed; no canary authorizes
                execution. Neither MathCore nor ProofGate was invoked; this
                is synthetic gate behavior, not model output. ABL-0001 remains
                draft and H001–H005 remain untested.
              </p>
              <p className="mt-2">
                <strong>Reference paths:</strong>{" "}
                <code>evals/ablation/canaries.py</code>,{" "}
                <code>evals/ablation/engine.py</code>, and{" "}
                <code>archon/tests/test_ablation_canaries.py</code>. Canary
                report SHA-256{" "}
                <code>fea5d96920c0bba243e6e937f17c2de8bbdafa288dfd2db833ebf10fad5febda</code>.
              </p>
              <p className="mt-2">
                <a className="text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}evidence/data/2026-12-16-abl-0001-canary.json`}>
                  Inspect synthetic canary inputs and outcomes
                </a>
              </p>
            </details>
            <details
              id="show-work-webgpu"
              className="mt-3 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted"
              data-testid="show-work-webgpu"
            >
              <summary className="cursor-pointer font-semibold text-morgan-ink">
                WebGPU source exists; this browser did not dispatch
              </summary>
              <p className="mt-3">
                <strong>Reference equation:</strong>{" "}
                <code>y[i,j] = Σ(k) x[i,k] × W[j,k]</code>, with input
                <code>[M,K]</code>, row-major weights <code>[N,K]</code>, and
                output <code>[M,N]</code>. If dispatch occurs, each finite
                element must satisfy{" "}
                <code>|GPU - CPU| &lt;= 1e-4 + 1e-4 × |CPU|</code>.
              </p>
              <p className="mt-2">
                At CPU value 2.0, the illustrative bound is 0.0003, so 2.0002
                would pass. This example is not a GPU result. In Chrome 159 at
                390 CSS px, no adapter was available: the shader was not
                compiled, no GPU output shape was observed, dispatch and parity
                are unmeasured, and GPU inference did not occur. This single
                headless-browser run measured CPU fallback full-run times of
                76.9 ms (F32) and 45.6 ms (INT8-stored), with 378,112 and
                100,864 retained CPU tensor bytes. It was not repeated and is
                not total memory or an iPhone result. GPU timing, GPU memory,
                energy, and physical telemetry remain N/A. This browser check
                did not archive a CPU raw transcript or call MathCore or
                ProofGate; GPU raw output is unavailable.
              </p>
              <p className="mt-2">
                <strong>Reference paths:</strong>{" "}
                <code>lib/archon-inference/src/browser/webgpu-linear.ts</code>,
                <code>lib/archon-inference/src/browser/runtime.ts</code>, and{" "}
                <code>artifacts/archon-site/src/workers/webgpu-forward-verification-worker.ts</code>.
                The test command was{" "}
                <code>pnpm --filter @workspace/archon-site run test:webgpu-browser</code>;
                it passed as an availability-aware test with no browser errors.
                No GPU assertion count is reported.
              </p>
              <p className="mt-2">
                <a className="text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}labs/#webgpu-forward-lab`}>
                  Open the existing WebGPU Labs control
                </a>
                {" · "}
                <a className="text-morgan-cyan underline underline-offset-4" href="../build-info.json">
                  Inspect current commit, build date, and artifact hashes
                </a>
              </p>
            </details>
            <details
              id="show-work-implementation"
              className="mt-3 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted"
              data-testid="show-work-implementation"
            >
              <summary className="cursor-pointer font-semibold text-morgan-ink">
                How this Evidence section was implemented and checked
              </summary>
              <p className="mt-3">
                <strong>Problem and method:</strong> the four findings were
                split across dated reports. This update reuses the current
                Evidence route, native <code>details/summary</code>, and the
                static no-JavaScript page; it adds no runtime engine, package,
                or user-data storage.
              </p>
              <p className="mt-2">
                <strong>Files and checks:</strong>{" "}
                <code>artifacts/archon-site/src/App.tsx</code>,{" "}
                <code>artifacts/archon-site/public/evidence/index.html</code>,
                and the existing release/PWA test scripts. The build identity
                and external file hashes are linked below. The exact commands,
                counts, outcomes, and source hashes are in the dated
                show-your-work checkpoint.
              </p>
              <p className="mt-2">
                <a className="text-morgan-cyan underline underline-offset-4" href="../build-info.json">
                  Open the current build identity
                </a>
                {" · "}
                <a className="text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}evidence/data/2026-12-16-show-your-work-manifest.json`}>
                  Verify this update's hashes
                </a>
              </p>
            </details>
            <nav className="mt-4 flex flex-wrap gap-3" aria-label="Show-your-work records">
              <a
                className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
                href={`${import.meta.env.BASE_URL}evidence/data/2026-12-16-ten-case-correctness-trace.json`}
              >
                Open the raw ten-case trace
              </a>
              <a
                className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
                href={`${import.meta.env.BASE_URL}evidence/data/2026-12-16-show-your-work-manifest.json`}
              >
                Verify source and artifact hashes
              </a>
            </nav>
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              No training or held-out data was used. The 55-checkpoint queue
              and hybrid seeds remain locked. The full development record
              describes the minimum matched controls for future UTF-8 learning,
              patches, ragged INT8, WebGPU, and cartridges.
            </p>
          </div>
        </section>
        <section
          id="december-16-correctness-audit"
          className="mx-auto max-w-[1120px] px-5 pb-6 md:px-12"
          aria-labelledby="december-16-correctness-audit-title"
          data-testid="december-16-correctness-audit"
        >
          <div className="rounded-sm border border-morgan-coral/70 bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-coral">
              16 December 2026 · correctness and consolidation · frozen base ee492e23b1dc
            </p>
            <h2 id="december-16-correctness-audit-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              The 0/100 result is a model failure, not a scoring-parser artifact
            </h2>
            <p className="mt-3 max-w-4xl leading-7 text-morgan-muted">
              A fresh host rerun reproduced 0/100 exact fixture answers for both
              F32 and INT8-stored outputs, alongside 77/100 raw completion
              agreement. All 100 F32 and all 100 INT8-stored completions contain
              no numeric answer span; the scorer compares the complete normalized
              completion, so answer-span extraction cannot explain this result.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <article className="border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
                <h3 className="font-semibold text-morgan-ink">Prompt, training, and decoding check</h3>
                <p className="mt-2">
                  The pinned Seed 7331 checkpoint and verifier use the same
                  320-token BPE codec and model configuration. Inference retains
                  BOS, removes the encoded prompt EOS, uses greedy argmax for at
                  most 16 tokens, then streams decoded BPE output. The pilot
                  trained next-token prediction for 80 steps on a small
                  project-authored prose corpus; it was not instruction-tuned.
                  No demonstrated framing or decode mismatch explains the
                  repetitive answers.
                </p>
              </article>
              <article className="border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
                <h3 className="font-semibold text-morgan-ink">Ten traced failures</h3>
                <p className="mt-2">
                  The diagnostic trace records each prompt’s UTF-8 bytes and
                  BPE IDs, per-step top logits and margins, F32/INT8-stored raw
                  text, and numeric-candidate scan. These host comparisons do
                  not call MathCore or ProofGate; their validator disposition is
                  therefore unavailable, not rejected.
                </p>
              </article>
            </div>
            <p className="mt-4 text-sm leading-6 text-morgan-muted">
              This does not contradict the historical direct UTF-8 395/528
              frozen-validation score: that was a different model, task, and
              validation split. The 4 December BPE 19/20 result measures raw
              output agreement, not correctness. Neither is fresh held-out
              evidence. No held-out data or training was used for this audit.
            </p>
            <nav className="mt-4 flex flex-wrap gap-3" aria-label="Download 16 December correctness evidence">
              <a
                className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
                href={`${import.meta.env.BASE_URL}evidence/data/2026-12-16-ten-case-correctness-trace.json`}
              >
                Download ten-case input-to-logit trace
              </a>
              <a
                className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
                href={`${import.meta.env.BASE_URL}evidence/data/2026-12-16-correctness-checkpoint-manifest.json`}
              >
                Verify checkpoint and artifact hashes
              </a>
            </nav>
            <p className="mt-4 border-l-4 border-morgan-yellow bg-morgan-page p-3 text-sm font-semibold leading-6 text-morgan-ink">
              WebGPU code contains WGSL projection shaders, but this browser had
              no WebGPU adapter: no shader pipeline compiled, no GPU dispatch
              occurred, and no GPU inference or parity result is claimed.
            </p>
          </div>
        </section>
        <section
          id="december-16-benchmark-canary"
          className="mx-auto max-w-[1120px] px-5 pb-6 md:px-12"
          aria-labelledby="december-16-benchmark-canary-title"
          data-testid="december-16-benchmark-canary"
        >
          <div className="rounded-sm border border-morgan-yellow/70 bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              16 December 2026 · host comparison and synthetic canaries
            </p>
            <h2 id="december-16-benchmark-canary-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              Reproduced output drift; correctness remains a failure
            </h2>
            <p className="mt-3 max-w-4xl leading-7 text-morgan-muted">
              The fixed 100-prompt host CPU comparison again matched 77/100
              complete F32 and INT8-stored token sequences; 23 changed. Exact
              independent fixture-answer scoring was 0/100 for F32, 0/100 for
              INT8-stored, and 0/100 for the bounded block-only INT8 intervention.
              These are diagnostic synthetic prompts, not untouched final-test
              evidence. The model outputs fail the answer fixture; output
              agreement is not accuracy.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <article className="border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
                <h3 className="font-semibold text-morgan-ink">Storage and tied weights</h3>
                <p className="mt-2">
                  F32: 384,120 bytes. INT8-stored: 108,472 bytes. The
                  block-only intervention serialized to 168,552 bytes in memory;
                  its file was not written. The embedding and LM head are tied,
                  so they cannot be independently quantized. Existing row-wise
                  scales are already per-output-channel; a second “per-channel”
                  run would duplicate the same method.
                </p>
              </article>
              <article className="border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted">
                <h3 className="font-semibold text-morgan-ink">Canary decisions</h3>
                <p className="mt-2">
                  Synthetic gate fixtures returned UNLOCK, ITERATE, and STOP;
                  a conflicting STOP/UNLOCK case returned STOP with the
                  registered canary rule ID. UNLOCK never grants execution
                  authority. ABL-0001 remains a draft; H001–H005 remain untested.
                </p>
              </article>
            </div>
            <p className="mt-4 text-sm leading-6 text-morgan-muted">
              Held-out data was not used. The frozen 11-seed baseline and Seed 55
              historical artifacts remain unchanged. Browser-stage timing,
              physical iPhone evidence, and all training remain pending.
            </p>
            <nav className="mt-4 flex flex-wrap gap-3" aria-label="Download 16 December evidence">
              <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}evidence/data/2026-12-16-int8-drift-audit.json`}>
                Download per-prompt INT8 drift audit
              </a>
              <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}evidence/data/2026-12-16-abl-0001-canary.json`}>
                Download synthetic canary report
              </a>
              <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}evidence/data/2026-12-16-artifact-hashes.json`}>
                Check dated artifact hashes
              </a>
            </nav>
          </div>
        </section>
        <section
          id="current-research-plan"
          className="mx-auto max-w-[1120px] px-5 pb-8 md:px-12"
          aria-labelledby="current-research-plan-title"
          data-testid="current-research-plan"
        >
          <div className="rounded-sm border border-morgan-cyan/60 bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              15 December 2026 · historical plan snapshot · 14 December profile follows
            </p>
            <h2 id="current-research-plan-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              Historical plan: two tracks toward useful, verified offline inference
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,1fr)_13rem] sm:items-start">
              <p className="max-w-3xl leading-7 text-morgan-muted">
                Learning quality and computation efficiency are both required.
                These are task-limited results and a research plan, not a claim
                that Archon is generally capable, safe, energy-efficient, or
                validated on a phone.
              </p>
              <figure className="december-update-figure mx-auto w-full max-w-[13rem]">
                <img
                  src={`${import.meta.env.BASE_URL}assets/december-update-bigfoot.webp`}
                  alt="Bigfoot carries the Morgan Company sign in a Santa hat, with holiday lights and a pink moth."
                  width="2048"
                  height="1890"
                  loading="lazy"
                  decoding="async"
                />
                <figcaption>December update artwork</figcaption>
              </figure>
            </div>
            <section
              id="consolidation-checkpoint-2026-12-15"
              className="mt-4 border border-morgan-cyan/50 bg-morgan-page p-4"
              aria-labelledby="consolidation-checkpoint-title"
              data-testid="consolidation-checkpoint-2026-12-15"
            >
              <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-yellow">
                15 December · consolidate before adding components
              </p>
              <h3 id="consolidation-checkpoint-title" className="mt-2 text-lg font-bold">
                Reuse what fits; measure before optimizing
              </h3>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                Audit finding: AnchorCore and FileAnchorLedger exist in this
                workspace, but the ledger uses Node file and crypto APIs and is
                not connected to browser inference. Local triangle math, gates,
                and session records are bounded substitutes—not canonical G4LO
                MathCore, ProofGate, or Ledger integration. G4LO source and a
                physical-sensor Watch interface are not in this checkout.
              </p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                Five-run host medians of 21.18 ms (F32) and 20.44 ms
                (INT8-stored) differ by 0.74 ms; five repeats provide no
                uncertainty estimate, and the difference is not evidence of a
                meaningful speedup. Public BPE inference does not call the
                ragged reducer, so ragged, SIMD, and WebGPU optimization stays
                deferred until profiling shows relevance.
              </p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                D001 is a user-run physical iPhone protocol, not a measurement
                result: matched F32 / INT8-stored workloads, offline verification,
                repeated cold and warm trials, and separate raw agreement and
                accuracy. Memory stays blank unless observable; elapsed time and
                battery are proxies, never joules.
              </p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                The five-seed hybrid plan remains proposed: compare BPE with
                fixed bytes, fixed bytes with byte novelty, and novelty with
                proposed Shannon-entropy patches; compare external validation
                against the identical raw outputs. Held-out data stays isolated,
                and the 55-checkpoint / 26,400-step queue stays locked.
              </p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                The 2,013,399,040-parameter candidate is counted but untrained.
                Raw weight-only arithmetic gives 8,053,596,160 bytes at F32 or
                2,013,399,040 bytes at one byte per parameter; neither is an
                artifact size or actual memory measurement.
              </p>
              <a className="mt-2 inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${labsPageUrl}#device-study`}>
                Open the D001 protocol and manual recorder
              </a>
            </section>
            <div className="mt-4 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted" data-testid="current-inference-profile">
              <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-yellow">Historical path finding · 15 December</p>
              <p className="mt-2">
                The public BPE inference path does not call a ragged segment
                reducer. Five warm runs on one host gave medians of 21.18 ms
                (F32) and 20.44 ms (INT8-stored). The 0.74 ms difference is not
                evidence of a meaningful speedup, and five repeats provide no
                uncertainty estimate. The independent Python path measured
                19.45 ms warm, with 18.43 ms in model forward calls.
              </p>
              <p className="mt-2">
                These were host profiles, not browser-stage, iPhone, energy, or
                peak-memory results. Evidence available in that snapshot did not justify a ragged
                kernel optimization. The Amdahl explorer below uses hypothetical
                assumptions only.
              </p>
              <a className="mt-2 inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}#efficiency-of-intelligence`}>Open the hypothetical Amdahl explorer</a>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <article id="december-13-validation" className="min-w-0 scroll-mt-24 border border-morgan-line bg-morgan-page p-4 sm:p-5" data-testid="current-learning-track">
                <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-yellow">13 December 2026 · frozen validation baseline</p>
                <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-cyan">Track A · Learning</p>
                <h3 className="mt-2 text-xl font-bold">Keep model failures visible</h3>
                <p className="mt-2 text-sm leading-6 text-morgan-muted">
                  Original direct UTF-8 held-out scores remain seed 11: 5/10,
                  seed 22: 2/10, and seed 33: 3/10 complete pairs. Later
                  historical test scores were 4/10, 7/10, and 4/10 for seeds
                  44, 55, and 66; 0/6 met the preregistered target.
                </p>
                <p className="mt-2 text-sm leading-6 text-morgan-muted">
                  The verified 11-seed extension reports 395/528 exact raw
                  answers, 132/264 complete pairs, and two numeric outputs for
                  unknown values on the frozen 48-record validation split.
                  It was used for checkpoint selection; it is not a fresh
                  held-out test.
                </p>
                <p className="mt-2 text-sm leading-6 text-morgan-muted">
                  The archived run manifest marks Seed 55’s 600-step
                  investigative reproduction complete; its start, selected,
                  and selection-record hashes match exactly. A separate
                  baseline retraining is not verified. The historical 7/10
                  score was not retested.
                </p>
                <details className="mt-3 border-y border-morgan-line py-2">
                  <summary className="flex min-h-11 cursor-pointer items-center font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                    Proposed training queue · not run
                  </summary>
                  <div className="space-y-3 py-3 text-sm leading-6 text-morgan-muted">
                    <p>For the 11-seed continuation, propose checkpoints at 600, 900, 1,200, 1,800, and 2,400 steps: 55 checkpoints and 26,400 total steps under one consistent schedule. Preserve optimizer and RNG state; do not train or tune against the historical held-out set.</p>
                    <p>Separately plan G4LO/BLT-inspired hybrid runs for seeds 77, 88, 99, 101, and 111, each with a same-seed non-hybrid control. Keep corpus, a newly locked held-out evaluation, parameter budget, learning rate, training budget, and quantization method fixed within every pair. Document the architectural differences before training.</p>
                    <p>Existing direct-byte validation runs for seeds 77, 88, 99, 110, and 121 are not hybrid runs. Reuse any as controls only after verifying that their exact configuration matches the preregistered paired protocol.</p>
                  </div>
                </details>
                <details
                  id="three-seed-gate"
                  className="mt-3 rounded border border-morgan-line p-4"
                  data-testid="three-seed-gate"
                >
                  <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-morgan-yellow underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                    Proposed three-seed gate · not approved
                  </summary>
                  <div className="space-y-3 py-3 text-sm leading-6 text-morgan-muted">
                    <p><strong>Status: proposed; synthetic decision-engine tests only.</strong> No training is authorized. The hypothesis is that one preregistered intervention improves every selected seed while meeting the aggregate thresholds; the null is that it does not clear all criteria. The 11-seed validation split already informed checkpoint selection, so selecting its median and low seed is post hoc and vulnerable to selection bias and regression to the mean.</p>
                    <p>Roles come only from immutable validation records: Seed 55 is fixed; rank by complete pairs ascending, exact answers ascending, numeric unknown errors descending, then seed ID ascending. The middle rank is Seed 44; the low rank is Seed 33.</p>
                    <div className="overflow-x-auto">
                      <table className="min-w-[34rem] border-collapse text-left text-sm">
                        <caption className="sr-only">Immutable three-seed validation baselines</caption>
                        <thead><tr><th scope="col" className="border-b border-morgan-line p-2">Role</th><th scope="col" className="border-b border-morgan-line p-2">Seed</th><th scope="col" className="border-b border-morgan-line p-2">Exact / 48</th><th scope="col" className="border-b border-morgan-line p-2">Pairs / 24</th><th scope="col" className="border-b border-morgan-line p-2">Unknown numeric</th></tr></thead>
                        <tbody>
                          <tr><th scope="row" className="border-b border-morgan-line p-2">Fixed anchor</th><td className="border-b border-morgan-line p-2">55</td><td className="border-b border-morgan-line p-2">43</td><td className="border-b border-morgan-line p-2">19</td><td className="border-b border-morgan-line p-2">0</td></tr>
                          <tr><th scope="row" className="border-b border-morgan-line p-2">Median</th><td className="border-b border-morgan-line p-2">44</td><td className="border-b border-morgan-line p-2">33</td><td className="border-b border-morgan-line p-2">10</td><td className="border-b border-morgan-line p-2">2</td></tr>
                          <tr><th scope="row" className="border-b border-morgan-line p-2">Low</th><td className="border-b border-morgan-line p-2">33</td><td className="border-b border-morgan-line p-2">27</td><td className="border-b border-morgan-line p-2">3</td><td className="border-b border-morgan-line p-2">0</td></tr>
                        </tbody>
                      </table>
                    </div>
                    <p>For non-horizon interventions, use same-seed controls at the same training horizon, change one variable, and freeze checkpoint selection before the run. Inspect validation only; do not open, score, or tune against held-out records.</p>
                    <ul className="list-disc space-y-1 pl-5">
                      <li><strong>STOP first:</strong> fewer than 112/144 exact answers; fewer than 42/72 complete pairs; any numeric answer for an unknown value; any Seed 55 regression; or any seed losing more than two exact answers or complete pairs.</li>
                      <li><strong>PASS:</strong> at least 122/144 exact answers, at least 54/72 complete pairs, zero numeric unknowns, and both primary metrics strictly improve for every seed.</li>
                      <li><strong>INCONCLUSIVE:</strong> every other result, including missing metrics or a one- or two-unit regression outside Seed 55. It does not unlock training.</li>
                    </ul>
                    <p>Raw model accuracy, independent MathCore validation, rejection or abstention, and corrected outputs remain separate. The synthetic gate does not evaluate a model or authorize the 55-checkpoint queue; preregistration approval and a compute budget are still required.</p>
                    <p>The existing prompt-sensitivity suite uses three synthetic count prompts and scripted or patched responses. It tests fixtures and output handling, not a trained model’s ability to reject fake premises.</p>
                  </div>
                </details>
                <p className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  <a className="min-h-11 text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}evidence/data/2026-12-13-eleven-seed-validation-results.json`}>Download validation results and raw failures</a>
                  <a className="min-h-11 text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}evidence/data/2026-12-13-seed55-reproduction-comparison.json`}>Download Seed 55 reproduction hashes</a>
                </p>
              </article>
              <article className="min-w-0 border border-morgan-line bg-morgan-page p-4 sm:p-5" data-testid="current-computation-track">
                <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-cyan">Track B · Computation</p>
                <h3 className="mt-2 text-xl font-bold">Separate measured CPU evidence from proposals</h3>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-morgan-muted">
                  <li><strong>Fixed patches:</strong> deterministic byte-length baseline.</li>
                  <li><strong>Byte novelty:</strong> causal byte-novelty fraction; not Shannon entropy or learned predictive uncertainty.</li>
                  <li><strong>Shannon entropy:</strong> proposed causal byte-probability rule; not implemented in the CPU reference.</li>
                  <li><strong>Ragged CPU reference:</strong> reconstructed, not the missing original source. It passed 15/15 fixtures and 7/7 hardening suites. On the specified 8-sequence / 64-patch / 1,000-row F32 feature-width-64 workload, packed storage used 256,296 bytes versus 526,336 dense bytes; scalar-oracle maximum difference was zero.</li>
                </ul>
                <p className="mt-3 text-sm leading-6 text-morgan-muted">
                  The comparison measured JavaScript CPU references only.
                  There is no compiled WASM SIMD ragged kernel or real WebGPU
                  adapter/kernel in this evidence; mocked fallback checks do
                  not count. No iPhone timing, battery, temperature, or joules
                  were measured.
                </p>
                <p className="mt-3 text-sm leading-6 text-morgan-muted">
                  Goal: verified offline inference on D001 iPhone after
                  explicit weight loading and integrity checks. The
                  probabilistic model, independent MathCore, ProofGate, and
                  persistent Ledger remain separate roles; the direct-byte
                  evaluation did not integrate those guards or correct model
                  outputs. Human authorization remains required.
                </p>
              </article>
            </div>
            <section
              id="ablation-engine-2026-12-14"
              className="mt-6 scroll-mt-24 border border-morgan-yellow/60 bg-morgan-page p-4 sm:p-5"
              aria-labelledby="ablation-engine-title"
              data-testid="ablation-engine-section"
            >
              <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
                14 December 2026 · research checkpoint · draft
              </p>
              <h3 id="ablation-engine-title" className="mt-2 text-xl font-bold sm:text-2xl">
                Archon / G4LO Ablation Engine v0.1
              </h3>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-morgan-muted">
                This is a deterministic experimental record and decision schema,
                not a production architecture commitment. Five hypotheses are
                unproven. No inference, training, held-out inspection, or physical
                device measurement was run for this checkpoint.
              </p>
              <p className="mt-3 text-sm leading-6 text-morgan-muted">
                The lifecycle records draft, registered, authorized, running,
                measured, validated, reviewed, and archived states, plus rejected,
                blocked, aborted, and invalid outcomes. Registration freezes a
                configuration; revisions require new IDs. Human authorization is
                bound to the configuration hash. Gate precedence is STOP, then
                UNLOCK, then ITERATE; UNLOCK grants eligibility for human review
                only, never execution authority.
              </p>
              <details id="ablation-hypotheses" className="mt-3 border-y border-morgan-line py-2">
                <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                  Read five hypotheses, nulls, and falsification criteria
                </summary>
                <div className="grid gap-3 py-3 md:grid-cols-2">
                  {ablationHypotheses.map((item) => (
                    <article key={item.id} className="min-w-0 border border-morgan-line p-4">
                      <p className="font-code text-xs uppercase tracking-wide text-morgan-yellow">
                        {item.id} · untested
                      </p>
                      <h4 className="mt-1 font-semibold">{item.title}</h4>
                      <dl className="mt-2 space-y-2 text-sm leading-6 text-morgan-muted">
                        <div>
                          <dt className="font-semibold text-morgan-ink">Hypothesis</dt>
                          <dd>{item.hypothesis}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-morgan-ink">Null hypothesis</dt>
                          <dd>{item.nullHypothesis}</dd>
                        </div>
                        <div>
                          <dt className="font-semibold text-morgan-ink">Falsification criterion</dt>
                          <dd>{item.falsification}</dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
              </details>
              <div className="mt-4 border-l-2 border-morgan-coral pl-3 text-sm leading-6 text-morgan-muted">
                <h4 className="font-semibold text-morgan-ink">ABL-0001 · draft, unregistered, unauthorized, not run</h4>
                <p className="mt-1">
                  Proposed comparison: preserve the existing small model’s raw
                  output, then record a separate independent MathCore disposition.
                  Keep model, prompt, dataset, seeds, runtime, and generation
                  settings fixed. Score with independent ground truth; do not give
                  oracle labels to the runtime validator.
                </p>
                <p className="mt-2">
                  The draft would count correct and incorrect answers, appropriate
                  and unnecessary model abstentions, incorrect accepted answers,
                  correct rejected answers, and validation overhead. Raw output
                  stays separate from validator rejection: a validator rejecting
                  an answer is not learned abstention. Model, dataset, seeds,
                  budgets, thresholds, and execution authority remain unset.
                </p>
              </div>
              <p className="mt-3 text-xs leading-5 text-morgan-muted">
                Missing values remain null, never zero. Evidence must be labeled
                measured, derived, simulated, historical, estimated, or
                unavailable; physical gates require physical evidence. The local
                SHA-256 event chain can reveal broken links but is not tamper-proof
                and does not authenticate a human. The 55-checkpoint queue remains
                locked pending approved preregistration and a compute budget.
                December 4 scores remain historical evidence, not the lead result.
              </p>
            </section>
            <div className="mt-4 border border-morgan-line p-4 text-sm leading-6 text-morgan-muted">
              <strong>Metrics stay separate:</strong> raw model accuracy is
              scored before any guard. MathCore validation, ProofGate
              rejection, abstention, and corrected outputs are distinct
              outcomes and were not measured by this training report. Battery
              percentage is not joules; USB input energy is not internal
              battery consumption; surface temperature is not processor
              temperature. Missing or zero denominators are N/A.
            </div>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              <a className="min-h-11 text-morgan-cyan underline underline-offset-4" href={`${labsPageUrl}#device-study`}>Open the D001 iPhone evidence notebook</a>
              <a className="min-h-11 text-morgan-cyan underline underline-offset-4" href="https://github.com/brogrizzly/archon-llm/blob/research/ragged-cpu-v0/docs/research/2026-12-12-ragged-cpu-reference-evidence.md" target="_blank" rel="noreferrer">Read reconstructed CPU reference evidence</a>
            </p>
          </div>
        </section>
        <section id="research-evidence-summary" className="mx-auto max-w-[1120px] px-5 pb-8 md:px-12" aria-labelledby="research-evidence-title" data-testid="research-evidence-summary">
          <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">Historical baseline results · retain for comparison</p>
            <h2 id="research-evidence-title" className="mt-2 text-2xl font-bold sm:text-3xl">Historical evidence and earlier release audits</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {routeCopy.research.evidenceCards.map((card) => (
                <article className="border border-morgan-line p-4" key={card.title}>
                  <h3 className="font-semibold">{card.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-morgan-muted">{card.body}</p>
                </article>
              ))}
            </div>
            <details id="december-6-release-audit" className="mt-4 border-y border-morgan-line py-2">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold">{routeCopy.research.releaseChecklistHeading}</summary>
              <div className="space-y-3 py-3 text-sm leading-6 text-morgan-muted">
                {routeCopy.research.releaseChecklist.map((item) => <p key={item}>{item}</p>)}
              </div>
            </details>
            <details id="december-7-completeness" className="mt-3 border-y border-morgan-line py-2">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold">
                December 7 completeness checklist · historical
              </summary>
              <div className="space-y-3 py-3 text-sm leading-6 text-morgan-muted">
                <p>
                  The 7 December record marked bounded software fixtures, release
                  routing, build identity, offline shell, file integrity, and
                  the narrow UTF-8 pilot as workspace work. It did not record a
                  new production release. Physical iPhone, Safari, VoiceOver,
                  airplane-mode, battery, thermal, and timing checks remained
                  unrun.
                </p>
                <p>
                  The historical pilot scores were 5/10, 2/10, and 3/10 for
                  seeds 11, 22, and 33 against a 9/10 target; the counted 2B
                  candidate was unapproved and untrained. This dated note does
                  not change the current production identity.
                </p>
                <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${repo}/blob/main/docs/research/december-7-master-traceability.md`}>
                  Open the full December 7 traceability record
                </a>
              </div>
            </details>
            <nav className="mt-4 flex flex-wrap gap-3" aria-label="Reproducible evidence and test sources">
              {routeCopy.research.sourceLinks.map((link) => (
                <a
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                  href={link.href}
                  key={link.href}
                  {...(link.href.startsWith('https://') ? { target: '_blank', rel: 'noreferrer' } : {})}
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </div>
        </section>
        <section
          id="implementation-roadmap"
          className="mx-auto max-w-[1120px] px-5 pb-8 md:px-12"
          aria-labelledby="implementation-roadmap-title"
          data-testid="implementation-roadmap"
        >
          <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">Research path · status kept explicit</p>
            <h2 id="implementation-roadmap-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              {routeCopy.research.implementationRoadmap.heading}
            </h2>
            <p className="mt-3 max-w-3xl leading-7 text-morgan-muted">
              {routeCopy.research.implementationRoadmap.intro}
            </p>
            <ol className="mt-5 grid gap-3 md:grid-cols-2">
              {routeCopy.research.implementationRoadmap.stages.map((stage, index) => (
                <li className="min-w-0 border border-morgan-line p-4" key={stage.title}>
                  <p className="font-code text-xs uppercase tracking-wide text-morgan-cyan">
                    {String(index + 1).padStart(2, "0")} · {stage.status}
                  </p>
                  <h3 className="mt-2 font-semibold">{stage.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-morgan-muted">{stage.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
        <section
          id="offline-phone-slice-01"
          className="mx-auto max-w-[1120px] px-5 pb-8 md:px-12"
          aria-labelledby="offline-phone-slice-evidence-title"
          data-testid="offline-phone-slice-evidence"
        >
          <span id="offline-phone-slice-evidence" className="anchor-alias" aria-hidden="true" />
          <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              {triangleSliceCopy.eyebrow} · {triangleSliceCopy.maturity}
            </p>
            <h2 id="offline-phone-slice-evidence-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              {triangleSliceCopy.heading}
            </h2>
            <p className="mt-3 max-w-3xl leading-7 text-morgan-muted">
              {triangleSliceCopy.summary}
            </p>
            <p className="mt-3 border-l-2 border-morgan-coral pl-3 text-sm leading-6 text-morgan-muted">
              Stage A/B are software-only. Physical iPhone inference and resource evidence remain pending. This workspace checkpoint has not been published to the current public deployment.
            </p>
            <nav className="mt-4 flex flex-wrap gap-4" aria-label="One Triangle research checkpoint">
              <a
                className="inline-flex min-h-11 items-center underline underline-offset-4"
                href={`${labsPageUrl}#offline-phone-slice-01`}
              >
                Open the One Triangle software experiment
              </a>
              <a
                className="inline-flex min-h-11 items-center underline underline-offset-4"
                href="https://github.com/brogrizzly/archon-llm/blob/main/docs/research/archon-g4lo-offline-phone-slice-01-2026-12-08.md"
                target="_blank"
                rel="noreferrer"
              >
                {triangleSliceCopy.documentationLinkLabel}
              </a>
            </nav>
          </div>
        </section>
        <section
          id="compute-backends"
          className="mx-auto max-w-[1120px] px-5 pb-8 md:px-12"
          aria-labelledby="compute-backends-title"
          data-testid="compute-backend-research"
        >
          <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              {routeCopy.research.computeDirection.eyebrow}
            </p>
            <h2 id="compute-backends-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              {routeCopy.research.computeDirection.heading}
            </h2>
            <blockquote className="mt-4 border-l-2 border-morgan-coral pl-4">
              <p className="text-sm font-semibold text-morgan-coral">
                {routeCopy.research.computeDirection.questionLabel}
              </p>
              <p className="mt-1 text-lg font-semibold leading-7">
                {routeCopy.research.computeDirection.question}
              </p>
            </blockquote>
            <p className="mt-4 max-w-3xl leading-7 text-morgan-muted">
              {routeCopy.research.computeDirection.intro}
            </p>
            <h3 className="mt-6 text-xl font-bold">
              {routeCopy.research.computeDirection.backendHeading}
            </h3>
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {routeCopy.research.computeDirection.backends.map((backend) => (
                <li className="border border-morgan-line p-4" key={backend.title}>
                  <h4 className="font-semibold">{backend.title}</h4>
                  <p className="mt-1 font-code text-xs uppercase tracking-wide text-morgan-cyan">
                    {backend.status}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-morgan-muted">{backend.details}</p>
                </li>
              ))}
            </ul>
            <h3 className="mt-6 text-xl font-bold">
              {routeCopy.research.computeDirection.sequenceHeading}
            </h3>
            <ol className="mt-2 list-decimal space-y-2 pl-6 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.computeDirection.sequence.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <h3 className="mt-6 text-xl font-bold">
              {routeCopy.research.computeDirection.measurementHeading}
            </h3>
            <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.computeDirection.measurements.map((measurement) => (
                <li key={measurement}>{measurement}</li>
              ))}
            </ul>
            <p className="mt-4 border-l-2 border-morgan-cyan pl-3 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.computeDirection.routingNote}
            </p>
            <p className="mt-3 border-l-2 border-morgan-coral pl-3 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.computeDirection.limitNote}
            </p>
            <nav className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="WebGPU research references">
              <a className="min-h-11 underline underline-offset-4" href={`${labsPageUrl}#webgpu-forward-lab`}>
                Open the optional Device Lab verification
              </a>
              <a className="underline underline-offset-4" href="https://github.com/brogrizzly/archon-llm/blob/main/docs/archon-webgpu-wasm-research-direction-2026-12-08.md" target="_blank" rel="noreferrer">
                Read the dated project checkpoint
              </a>
              <a className="underline underline-offset-4" href="https://gpuweb.github.io/gpuweb/wgsl/" target="_blank" rel="noreferrer">W3C WGSL specification</a>
              <a className="underline underline-offset-4" href="https://developer.mozilla.org/en-US/docs/Web/API/WGSLLanguageFeatures" target="_blank" rel="noreferrer">WGSL feature detection</a>
              <a className="underline underline-offset-4" href="https://developer.chrome.com/blog/new-in-webgpu-123" target="_blank" rel="noreferrer">DP4a WGSL reference</a>
            </nav>
          </div>
        </section>
        <section
          id="direct-utf8-postmortem"
          className="mx-auto max-w-[1120px] px-5 pb-8 md:px-12"
          aria-labelledby="direct-utf8-postmortem-title"
          data-testid="direct-utf8-postmortem"
        >
          <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              {routeCopy.research.utf8Pilot.eyebrow}
            </p>
            <h2 id="direct-utf8-postmortem-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              {routeCopy.research.utf8Pilot.heading}
            </h2>
            <p className="mt-3 border-l-2 border-morgan-coral pl-3 font-semibold leading-7">
              {routeCopy.research.utf8Pilot.unknown}
            </p>
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.utf8Pilot.architecture}
            </p>
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.utf8Pilot.grading}
            </p>
            <h3 className="mt-5 text-lg font-bold">
              {routeCopy.research.utf8Pilot.resultsHeading}
            </h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-3">
              {routeCopy.research.utf8Pilot.results.map((result) => (
                <li className="border border-morgan-line p-4" key={result.seed}>
                  <h4 className="font-semibold">{result.seed}</h4>
                  <p className="mt-2 text-sm">{result.answers}</p>
                  <p className="font-code text-sm text-morgan-cyan">{result.pairs}</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.utf8Pilot.resultSummary}
            </p>
            <details className="mt-4 border-y border-morgan-line py-2">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold">
                {routeCopy.research.utf8Pilot.hypothesesHeading}
              </summary>
              <ul className="list-disc space-y-2 py-3 pl-6 text-sm leading-6 text-morgan-muted">
                {routeCopy.research.utf8Pilot.hypotheses.map((hypothesis) => (
                  <li key={hypothesis}>{hypothesis}</li>
                ))}
              </ul>
            </details>
            <p className="mt-4 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.utf8Pilot.pairCaveat}
            </p>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.utf8Pilot.lengthCaveat}
            </p>
            <details className="mt-4 border-y border-morgan-line py-2">
              <summary className="flex min-h-12 cursor-pointer items-center font-semibold">
                {routeCopy.research.utf8Pilot.ablationsHeading}
              </summary>
              <ul className="list-decimal space-y-2 py-3 pl-6 text-sm leading-6 text-morgan-muted">
                {routeCopy.research.utf8Pilot.ablations.map((ablation) => (
                  <li key={ablation}>{ablation}</li>
                ))}
              </ul>
            </details>
            <p className="mt-4 border-l-2 border-morgan-yellow bg-morgan-page p-4 text-lg font-bold text-morgan-coral">
              {routeCopy.research.utf8Pilot.principle}
            </p>
            <p className="mt-2 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.utf8Pilot.principleNote}
            </p>
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.utf8Pilot.energyNote}
            </p>
            <p className="mt-3 border-l-2 border-morgan-cyan pl-3 text-sm leading-6 text-morgan-muted">
              {routeCopy.research.utf8Pilot.bltNote}
            </p>
            <h3 className="mt-5 text-lg font-bold">{routeCopy.research.utf8Pilot.sourcesHeading}</h3>
            <nav className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Direct UTF-8 pilot sources">
              {routeCopy.research.utf8Pilot.sources.map((source) => (
                <a
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                  href={source.href}
                  key={source.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  {source.label}
                </a>
              ))}
            </nav>
          </div>
        </section>
        <Suspense fallback={<div className="lab-load-placeholder" role="status">Loading the research page…</div>}>
          <Int4ResearchExplainer />
          <ResearchRounds language={language} />
          <IndustryApplications />
        </Suspense>
          </div>
        </details>
        <nav className="mx-auto flex max-w-[1120px] flex-wrap gap-3 px-5 py-8 md:px-12" aria-label="Continue to labs and math">
          <a className="button-primary inline-flex min-h-12 items-center border border-morgan-yellow px-4 py-3 font-semibold text-morgan-yellow" href={labsPageUrl}>
            Open Device Lab
          </a>
          <a className="inline-flex min-h-12 items-center border border-morgan-line px-4 py-3 font-semibold" href={mathReferenceUrl}>
            Read the math guide
          </a>
          <a className="inline-flex min-h-12 items-center border border-morgan-line px-4 py-3 font-semibold" href={`${import.meta.env.BASE_URL}`}>
            Back to the beginning
          </a>
        </nav>
      </main>
      <RouteFooter currentPage="evidence" />
    </div>
  );
}

function LabsPage({
  offlineShellReadiness,
  launchChatOnMount = false,
}: {
  offlineShellReadiness: ReturnType<typeof useOfflineShellReadiness>;
  launchChatOnMount?: boolean;
}) {
  const { language } = useAccessibilityPreferences();
  const routeText = siteRouteCopy[language];
  const [chatLaunchPending, setChatLaunchPending] = useState(launchChatOnMount);
  const [iphoneGuideContainer, setIphoneGuideContainer] = useState<HTMLDivElement | null>(null);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [quantizedFile, setQuantizedFile] = useState<File | null>(null);
  const [sharedModelStatus, setSharedModelStatus] = useState<string | null>(
    "Historical direct UTF-8 results are shown below; that private checkpoint is not served here. No BPE model is loaded.",
  );
  const [runtimeGenerationCap, setRuntimeGenerationCap] = useState<number | null>(null);
  const [inferenceBusy, setInferenceBusy] = useState(false);
  const inferenceBusyRef = useRef(false);
  const [runtimeTransitionBusy, setRuntimeTransitionBusy] = useState(false);
  const triangleModelRuntimeRef = useRef<TriangleModelRuntime | null>(null);
  const runtimeTransitionBusyRef = useRef(false);
  const reportInferenceBusy = useCallback((busy: boolean) => {
    inferenceBusyRef.current = busy;
    setInferenceBusy(busy);
  }, []);
  const reportRuntimeTransitionBusy = useCallback((busy: boolean) => {
    runtimeTransitionBusyRef.current = busy;
    setRuntimeTransitionBusy(busy);
  }, []);
  const isRuntimeOperationBusy = useCallback(
    () => inferenceBusyRef.current || runtimeTransitionBusyRef.current,
    [],
  );
  const isRuntimeTransitionActive = useCallback(
    () => runtimeTransitionBusyRef.current,
    [],
  );
  const markChatLaunchHandled = useCallback(() => setChatLaunchPending(false), []);
  const clearSelections = () => {
    setReferenceFile(null);
    setQuantizedFile(null);
    setSharedModelStatus("Selected file handles cleared. No worker is loaded.");
  };
  useEffect(() => {
    setPageMetadata("/labs/");
  }, []);
  useEffect(() => {
    const openLocalChat = () => {
      setChatLaunchPending(true);
    };
    window.addEventListener("archon-open-chat", openLocalChat);
    return () => window.removeEventListener("archon-open-chat", openLocalChat);
  }, []);
  return (
    <div id="top" className="archon-site min-h-[100dvh] bg-morgan-page text-morgan-ink">
      <a href="#main" className="sr-only z-50 rounded bg-morgan-blue px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        {homeCopy[language].skip}
      </a>
      <RouteHeader currentPage="labs" sticky />
      <main id="main" tabIndex={-1} lang="en">
        <section lang={language} className="mx-auto max-w-[1120px] px-5 py-8 md:px-12" aria-labelledby="evidence-page-title">
          <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-yellow">{routeText.labsEyebrow}</p>
          <h1 id="evidence-page-title" className="portal-page-title mt-2">
            {routeText.labsTitle}
          </h1>
          <p className="mt-3 max-w-3xl text-base leading-7 text-morgan-muted">{routeText.labsLead}</p>
          {language !== "en-US" ? (
            <p lang={language} className="mt-3 border-l-2 border-morgan-yellow bg-morgan-panel p-3 text-sm leading-6 text-morgan-muted" data-testid="labs-language-scope">
              {routeText.labsLanguageScope}
            </p>
          ) : null}
          <p className="mt-5 border-l-4 border-morgan-yellow bg-morgan-blue/40 p-4 text-sm font-semibold leading-6 text-morgan-ink" data-testid="runtime-caveat-page">
            {routeText.labsRuntime}
          </p>
          <LabsSectionNavigation />
        </section>
        <details className="portal-section-disclosure portal-labs-notebook mx-auto w-full max-w-[1120px]">
          <summary className="min-h-11 px-5 py-3 md:px-12">
            <h2>Device research notebook, model baselines, and experiments</h2>
          </summary>
          <div className="w-full">
            <div>
        <section
          id="device-study"
          tabIndex={-1}
          className="mx-auto max-w-[1120px] scroll-mt-32 px-5 pb-8 md:px-12"
          aria-labelledby="device-study-title"
          data-testid="device-study"
        >
          <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              Current device research · no physical measurements recorded
            </p>
            <h2 id="device-study-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              D001 iPhone evidence notebook
            </h2>
            <p className="mt-3 mb-5 max-w-3xl leading-7 text-morgan-muted">
              Use the existing F32 / INT8 comparison only after verified model
              loading. Record manual observations here and export a JSON
              evidence file. The form does not run inference, collect sensor
              data, save records, or upload them.
            </p>
            <DeviceStudyRecorder />
          </div>
        </section>
        <section
          id="historical-baseline"
          tabIndex={-1}
          className="mx-auto max-w-[1120px] scroll-mt-32 px-5 pb-8 md:px-12"
          aria-labelledby="historical-baseline-title"
        >
          <div className="rounded-sm border border-morgan-line bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-yellow">Historical baselines · 4 December 2026 retained for comparison</p>
            <h2 id="historical-baseline-title" className="mt-2 text-2xl font-bold">Earlier host and direct UTF-8 results</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <article className="min-w-0 border border-morgan-line p-4">
                <h3 className="text-xl font-bold">Public BPE storage and output comparison</h3>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[10rem_1fr]">
                  <dt>F32 reference</dt><dd>384,120 bytes</dd>
                  <dt>Experimental INT8</dt><dd>108,472 bytes</dd>
                  <dt>Storage reduction</dt><dd>71.8%; file size only</dd>
                  <dt>Original host match</dt><dd>19/20 identical raw completions; one changed</dd>
                  <dt>Expanded host match</dt><dd>77/100 raw outputs; 23 changed</dd>
                </dl>
                <p className="mt-3 text-sm leading-6 text-morgan-muted">Output agreement is not correctness, accuracy, or phone performance. The browser dequantizes stored weights and computes in floating point.</p>
                <a className="mt-3 inline-flex min-h-12 items-center text-morgan-cyan underline underline-offset-4" href={`${repo}/blob/main/docs/public-bpe-quantization-pilot.md`} target="_blank" rel="noreferrer">Read the historical method and limits</a>
              </article>
              <article id="count-pilot" className="min-w-0 border border-morgan-line p-4">
                <h3 className="text-xl font-bold">Direct UTF-8 count pilot</h3>
                <p className="mt-3 text-sm leading-6 text-morgan-muted">The original held-out pair scores were seed 11: 5/10, seed 22: 2/10, and seed 33: 3/10. Later historical seeds 44, 55, and 66 scored 4/10, 7/10, and 4/10. None met the 9/10 criterion.</p>
                <p className="mt-2 text-sm leading-6 text-morgan-muted">The seed 55 reproduction exactly matched saved training artifacts but did not rescore held-out data. The private direct UTF-8 weights are not served here.</p>
                <a className="mt-3 inline-flex min-h-12 items-center text-morgan-cyan underline underline-offset-4" href={`${repo}/blob/main/docs/evidence-pilot-evaluation.md`} target="_blank" rel="noreferrer">Read the frozen task and historical test evidence</a>
              </article>
            </div>
            <div className="mt-4 border border-morgan-line p-4 text-sm leading-6">
              <p><strong>2B architecture:</strong> counted design proposal, not trained. No full-scale or general-purpose checkpoint exists.</p>
              <p className="mt-2">No verified physical iPhone timing, battery, energy-per-token, thermal or VoiceOver results are available. The browser cannot substitute for those measurements.</p>
            </div>
          </div>
        </section>
        <section id="offline-model-lab" tabIndex={-1} className="mx-auto max-w-[1120px] scroll-mt-8 px-5 md:px-12" aria-labelledby="local-experiment-choice-title" data-testid="shared-local-experiment-loader">
          <div className="rounded-sm border border-morgan-line bg-morgan-panel p-4 sm:p-5">
            <h2 id="local-experiment-choice-title" className="font-code text-sm uppercase tracking-[.12em]">Offline model bench · public BPE experiment</h2>
            <div className="mt-4 grid max-w-4xl gap-3 sm:grid-cols-2" data-testid="shared-local-bundle-picker">
              <>
                <label className="grid gap-2 text-sm font-semibold sm:col-span-2" htmlFor="input-g4lo-reference-file">
                  F32 reference file
                  <input
                    key={`bpe-reference-${referenceFile?.name ?? "empty"}`}
                    id="input-g4lo-reference-file"
                    type="file"
                    accept=".safetensors,application/octet-stream"
                    className="min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page p-2 text-sm file:mr-3 file:min-h-10 file:border-0 file:bg-morgan-yellow file:px-3 file:font-semibold file:text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    aria-describedby="shared-loader-help"
                    data-testid="input-g4lo-reference-file"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0] ?? null;
                      setReferenceFile(file);
                      setSharedModelStatus(file ? "F32 file selected but not yet verified. Select the experimental INT8 file too, then load the pair." : "F32 file cleared.");
                    }}
                  />
                </label>
                <label className="grid gap-2 text-sm font-semibold sm:col-span-2" htmlFor="input-g4lo-quantized-file">
                  Experimental INT8 weight file
                  <input
                    key={`bpe-int8-${quantizedFile?.name ?? "empty"}`}
                    id="input-g4lo-quantized-file"
                    type="file"
                    accept=".safetensors,application/octet-stream"
                    className="min-h-12 w-full rounded-sm border border-morgan-line bg-morgan-page p-2 text-sm file:mr-3 file:min-h-10 file:border-0 file:bg-morgan-yellow file:px-3 file:font-semibold file:text-morgan-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow"
                    aria-describedby="shared-loader-help"
                    data-testid="input-g4lo-quantized-file"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0] ?? null;
                      setQuantizedFile(file);
                      setSharedModelStatus(file ? "INT8 file selected but not yet verified. Select the F32 reference too, then load the pair." : "INT8 file cleared.");
                    }}
                  />
                </label>
              </>
            </div>
            <p id="shared-loader-help" className="mt-3 max-w-4xl text-sm leading-6 text-morgan-muted">
              Historical UTF-8 results below are evidence only; the private checkpoint is not served. The Device Lab can retrieve the public BPE bundle only after an explicit action. Any selected files are checked for format, dimensions, byte length and SHA-256 before inference.
            </p>
            <button
              type="button"
              className="mt-3 min-h-11 border border-morgan-line px-3 py-2 text-sm font-semibold"
              onClick={clearSelections}
              data-testid="clear-shared-model-selection"
            >
              Clear selected files
            </button>
            <p className="mt-3 text-sm leading-6 text-morgan-muted" role="status" aria-live="polite" data-testid="shared-model-loader-status">
              <strong>Current local model:</strong> {sharedModelStatus ?? "No model loaded."} Only the selected experiment is mounted; switching stops and unloads the previous worker. Its selected files serve that experiment's local controls; the public BPE pair is reused by its comparison and benchmark.
            </p>
          </div>
        </section>
        <RaggedCpuBenchmark />
        <WebGpuForwardLab />
        <Suspense fallback={<div className="lab-load-placeholder" role="status">Loading the selected local experiment…</div>}>
            <G4loQuantizedExercise
              offlineShellReadiness={offlineShellReadiness}
              languageOverride="en-US"
              onModelStatusChange={setSharedModelStatus}
              onInferenceBusyChange={reportInferenceBusy}
              runtimeGenerationCap={runtimeGenerationCap}
              runtimeTransitionBusy={runtimeTransitionBusy}
              isRuntimeTransitionBusy={isRuntimeTransitionActive}
              triangleModelRuntimeRef={triangleModelRuntimeRef}
               openChatOnMount={chatLaunchPending}
               onChatLaunchHandled={markChatLaunchHandled}
              referenceFile={referenceFile}
              quantizedFile={quantizedFile}
              iphoneGuideContainer={iphoneGuideContainer}
            />
        </Suspense>
        <Suspense fallback={<div className="mx-auto max-w-[1120px] px-5 py-6 text-sm text-morgan-muted" role="status">Loading the patching experiment…</div>}>
          <DynamicPatchingLab
            inferenceBusy={inferenceBusy}
            isInferenceBusy={isRuntimeOperationBusy}
            onTransitionBusyChange={reportRuntimeTransitionBusy}
            onRuntimeGenerationCapChange={setRuntimeGenerationCap}
          />
        </Suspense>
        <Suspense fallback={<div className="mx-auto max-w-[1120px] px-5 py-6 text-sm text-morgan-muted" role="status">Loading scalar calculus fixture…</div>}>
          <BackpropagationLab />
        </Suspense>
        <Suspense fallback={<div className="mx-auto max-w-[1120px] px-5 py-6 text-sm text-morgan-muted" role="status">Loading the deterministic One Triangle fixture…</div>}>
          <OfflinePhoneSlice01
            triangleModelRuntimeRef={triangleModelRuntimeRef}
            modelReady={sharedModelStatus?.startsWith("Public BPE file pair verified and loaded") ?? false}
          />
        </Suspense>
            </div>
          </div>
          <div
            ref={setIphoneGuideContainer}
            className="w-full"
            data-testid="iphone-install-guide-container"
          />
        </details>
        <nav className="mx-auto flex max-w-[1120px] flex-wrap gap-3 px-5 py-8 md:px-12" aria-label="Continue reading">
          <a className="inline-flex min-h-12 items-center border border-morgan-line px-4 py-3 font-semibold" href={evidencePageUrl}>Research &amp; testing</a>
          <a className="inline-flex min-h-12 items-center border border-morgan-line px-4 py-3 font-semibold" href={mathReferenceUrl}>Static math guide</a>
          <a className="inline-flex min-h-12 items-center border border-morgan-line px-4 py-3 font-semibold" href={`${import.meta.env.BASE_URL}`}>Back to the beginning</a>
        </nav>
      </main>
      <RouteFooter currentPage="labs" />
    </div>
  );
}

function focusWhenRendered(targetId: string) {
  const routePath = normalizeRoutePath(window.location.pathname);
  const roundAlias = /^round-0([1-7])$/.exec(targetId);
  const backpropStageAlias =
    /^backprop-stage-0[2-7]-lab$/.test(targetId) && /\/labs\/?$/.test(routePath);
  const resolvedTargetId =
    targetId === "route-reading"
      ? "main"
      : roundAlias && (/\/evidence\/?$|\/research\/?$/.test(routePath))
        ? `research-round-${roundAlias[1]}`
        : targetId;
  const focusTarget = () => {
    const target =
      document.getElementById(resolvedTargetId) ??
      (backpropStageAlias
        ? document.getElementById("backpropagation-research-experiments")
        : null);
    if (!(target instanceof HTMLElement)) return false;
    for (let parent: HTMLElement | null = target; parent; parent = parent.parentElement) {
      if (parent instanceof HTMLDetailsElement) parent.open = true;
    }
    target.tabIndex = -1;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const alignTarget = () => {
      const targetTop = target.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({
        top: Math.max(0, targetTop),
        behavior: reducedMotion ? "instant" : "smooth",
      });
      target.focus({ preventScroll: true });
    };
    alignTarget();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (
          window.location.hash.slice(1) !== targetId ||
          document.activeElement !== target
        ) return;
        const top = target.getBoundingClientRect().top;
        if (top > 180 || top < -100) alignTarget();
      });
    });
    return true;
  };
  if (focusTarget()) return;
  const observer = new MutationObserver(() => {
    if (focusTarget()) {
      observer.disconnect();
      window.clearTimeout(timeout);
    }
  });
  const timeout = window.setTimeout(() => observer.disconnect(), 10_000);
  observer.observe(document.body, { childList: true, subtree: true });
}

function AppContent() {
  const { language } = useAccessibilityPreferences();
  const text = homeCopy[language];
  const presentation = homePresentation[language];
  const learnContent = getLearnJourneyContent(language);
  const offlineShellReadiness = useOfflineShellReadiness();
  const [localDemoReady, setLocalDemoReady] = useState(() =>
    typeof window !== "undefined" &&
    ["#public-demo", "#evidence-pilot"].includes(window.location.hash),
  );
  const [legacyAccessibilityPortalRoot, setLegacyAccessibilityPortalRoot] = useState<HTMLDivElement | null>(null);
  const localDemoSentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    performance.mark("archon-app-ready");
  }, []);
  useEffect(() => {
    document.querySelectorAll<HTMLAnchorElement>('a[href="#route-reading"]').forEach((link) => {
      link.href = "#main";
    });
  }, []);
  const focusTextDemo = () => {
    setLocalDemoReady(true);
    focusWhenRendered("use-archon");
  };
  useEffect(() => {
    const handleHashNavigation = () => {
      let targetId: string;
      try {
        targetId = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      if (!targetId) return;
      if (targetId === "public-demo" || targetId === "evidence-pilot") {
        setLocalDemoReady(true);
      }
      focusWhenRendered(targetId);
    };
    handleHashNavigation();
    window.addEventListener("hashchange", handleHashNavigation);
    window.addEventListener("popstate", handleHashNavigation);
    return () => {
      window.removeEventListener("hashchange", handleHashNavigation);
      window.removeEventListener("popstate", handleHashNavigation);
    };
  }, []);
  useEffect(() => {
    if (localDemoReady) return;
    const sentinel = localDemoSentinel.current;
    if (!sentinel) return;
    if (typeof IntersectionObserver === "undefined") {
      setLocalDemoReady(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          const hash = window.location.hash;
          const explicitDemoTarget = ["#use-archon", "#public-demo", "#evidence-pilot"].includes(hash);
          if (hash && !explicitDemoTarget) return;
          setLocalDemoReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [localDemoReady]);
  const currentPath = normalizeRoutePath(window.location.pathname);
  const currentHash = window.location.hash.slice(1);
  useEffect(() => {
    if (!document.querySelector("#root .archon-site")) return;
    document.querySelectorAll<HTMLElement>("body > a.skip-link, body > a.static-skip-link").forEach((link) => {
      if (!link.closest("#root")) link.remove();
    });
  }, []);
  useEffect(() => {
    setPageMetadata(normalizeRoutePath(window.location.pathname));
  }, []);
  const researchHashes = new Set([
    "research-testing",
    "industry-applications",
    "future-demonstrations",
  ]);
  const labsHashes = new Set([
    "device-study",
    "training-history",
    "benchmark-lab",
    "dynamic-patching",
    "backpropagation-lab",
    "offline-phone-slice-01",
    "offline-model-lab",
    "ragged-bench",
    "webgpu-forward-lab",
    "iphone-install-guide",
  ]);
  const isResearchPage =
    /\/evidence\/?$/.test(currentPath) ||
    /\/research\/?$/.test(currentPath) ||
    (currentPath === "/" && researchHashes.has(currentHash));
  const isLabsPage =
    /\/labs\/?$/.test(currentPath) ||
    (/\/evidence\/?$/.test(currentPath) &&
      labsHashes.has(currentHash)) ||
    (currentPath === "/" && labsHashes.has(currentHash));
  const legacySupportHashes = new Set([
    "support-the-project",
    "complementing-intelligence-title",
    "support-portfolio-audit-card",
    "model-agnostic-architecture-title",
    "support-project-wedge-title",
  ]);
  const legacyMathHashes = new Set([
    "g4lo-math",
    "efficiency-of-intelligence",
    "efficiency-calculator",
    "amdahl-explorer",
    "efficiency-calculator-title",
  ]);
  const legacyEvidenceDestinations: Record<string, string> = {
    "current-home-research": `${evidencePageUrl}#december-20-runtime-overhead`,
    "current-home-research-detail": `${evidencePageUrl}#december-20-runtime-overhead`,
    "current-home-research-title": `${evidencePageUrl}#december-20-runtime-overhead`,
    "current-inference-profile-title": `${evidencePageUrl}#current-inference-profile-title`,
    "december-16-host-drift-summary": `${evidencePageUrl}#december-16-correctness-audit`,
    "research-infographic-placement": `${evidencePageUrl}#research-infographic-placement`,
    "hybrid-seed-infographic": `${evidencePageUrl}#hybrid-seed-infographic`,
    "consolidation-checkpoint-2026-12-15": `${evidencePageUrl}#consolidation-checkpoint-2026-12-15`,
    "static-evidence": `${evidencePageUrl}#static-evidence`,
  };
  const legacyLearnHash =
    currentHash === "plain-language" || currentHash.startsWith("journey-");
  const legacyDestination =
    currentPath !== "/"
      ? null
      : legacyLearnHash
        ? `${learnPageUrl}#${currentHash}`
        : legacySupportHashes.has(currentHash)
          ? `${supportPageUrl}#${currentHash}`
          : legacyMathHashes.has(currentHash)
            ? `${mathReferenceUrl}#${currentHash}`
          : legacyEvidenceDestinations[currentHash]
            ? legacyEvidenceDestinations[currentHash]
              : currentHash === "research"
                ? evidencePageUrl
                : currentHash === "morgan-field-notes"
                  ? `${supportPageUrl}#support-the-project`
                  : null;
  useEffect(() => {
    if (legacyDestination) window.location.replace(legacyDestination);
  }, [legacyDestination]);
  if (isLabsPage) {
    return (
      <LabsPage
        offlineShellReadiness={offlineShellReadiness}
        launchChatOnMount={currentHash === "archon-chat"}
      />
    );
  }
  if (isResearchPage) return <ResearchPage />;
  if (currentPath === "/learn") return <LearnPage />;
  if (currentPath === "/support") return <SupportPage />;
  if (currentPath === "/math") {
    return (
      <div className="portal-math-tools">
        <section className="portal-math-tools-intro mx-auto max-w-[1120px] px-5 py-6 md:px-12" aria-labelledby="portal-math-tools-title">
          <p className="font-code text-[13px] uppercase tracking-[.14em] text-morgan-yellow">Interactive calculations · browser-local</p>
          <h2 id="portal-math-tools-title" className="mt-2 font-editorial text-3xl sm:text-4xl">Math tools</h2>
          <p className="mt-3 max-w-3xl leading-7 text-morgan-muted">
            These bounded examples use entered or stated assumptions. They do not run, train, or change model weights. Unknown measurements stay unknown.
          </p>
        </section>
        <HomeG4loCalculatorGate />
        <div
          id="efficiency-of-intelligence"
          className="mx-auto grid max-w-[1120px] gap-5 px-5 pb-8 md:px-12"
        >
          <EfficiencyCalculator />
          <AmdahlExplorer />
        </div>
      </div>
    );
  }
  if (legacyDestination) {
    return (
      <main className="portal-legacy-redirect mx-auto max-w-2xl px-5 py-12" id="main" tabIndex={-1}>
        <h1 className="font-editorial text-3xl">This section has moved.</h1>
        <p className="mt-3">Open the linked destination to continue reading.</p>
        <a className="mt-4 inline-flex min-h-11 items-center underline underline-offset-4" href={legacyDestination}>Continue to the section</a>
      </main>
    );
  }
  if (currentPath === "/") {
    return (
      <div id="top" className="archon-site portal-home min-h-[100dvh] bg-morgan-page text-morgan-ink">
        <a href="#main" className="sr-only z-50 rounded bg-morgan-blue px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">{text.skip}</a>
        <RouteHeader currentPage="home" />
        <main id="main" tabIndex={-1} lang="en">
          <section lang={language} className="portal-home-hero mx-auto max-w-[1120px] px-5 py-8 md:px-12 md:py-12" aria-labelledby="hero-title" data-testid="home-hero">
            <p className="home-kicker font-code"><span aria-hidden="true" />{text.badge}</p>
            <h1 id="hero-title" className="hero-title">{text.title}</h1>
            <p className="home-positioning" data-testid="home-positioning">{presentation.positioning}</p>
            <p className="home-subtitle" data-testid="home-subtitle">{presentation.subtitle}</p>
            <nav className="portal-home-actions" aria-label="Primary actions">
              <a className="portal-primary-action" href="#use-archon" onClick={focusTextDemo}>{text.tryDemo}</a>
            </nav>
            <R3Record page="home" language={language} base={import.meta.env.BASE_URL} />
            <LatestResearchCheckpoint />
            <p className="mt-4 border-l-2 border-morgan-yellow bg-morgan-panel p-3 text-sm leading-6 text-morgan-muted" lang={language} data-testid="home-language-scope">
              {siteRouteCopy[language].homeLanguageScope}
            </p>
          </section>

          <section
            id="why-be-excited-about-archon"
            lang="en"
            className="why-archon-section mx-auto my-4 max-w-[1120px] px-5 py-7 md:px-12"
            aria-labelledby="why-archon-title"
            data-testid="why-be-excited-about-archon"
          >
            <header className="why-archon-heading">
              <h2 id="why-archon-title" className="mt-2 font-editorial text-3xl sm:text-4xl">Why Be Excited About Archon?</h2>
              <p className="mt-4 max-w-3xl text-lg leading-7">
                What if AI belonged to you, worked offline, respected your battery,
                and could explain why its decisions were accepted or refused?
              </p>
            </header>
            <div className="why-archon-cards mt-5">
              <article className="why-archon-card" data-testid="why-archon-card-flight-recorder">
                <h3>01 — AI With a Flight Recorder</h3>
                <p>Imagine an offline AI assistant whose decisions can be inspected, replayed and challenged. From field inspections to remote research, Archon aims to make AI accountable rather than mysterious.</p>
              </article>
              <article className="why-archon-card" data-testid="why-archon-card-ownership">
                <h3>02 — Intelligence You Can Own</h3>
                <p>Imagine downloading specialized AI cartridges like classic video games. A magical companion, mathematics tutor or accessibility assistant that runs locally, respects defined rules and requires no per-token cloud fees.</p>
              </article>
              <article className="why-archon-card" data-testid="why-archon-card-bytes">
                <h3>03 — Intelligence Without a Tokenizer Tax</h3>
                <p>Imagine AI that reads languages, mathematics, code and structured data directly as bytes, dynamically allocating computational resources according to information complexity rather than a fixed vocabulary.</p>
              </article>
            </div>
            <div className="why-archon-closing mt-5">
              <h3 className="font-editorial text-2xl sm:text-3xl">Small by Design. Ambitious by Purpose.</h3>
            <p className="mt-2 max-w-3xl leading-7">Archon is exploring a different relationship between intelligence, mathematics, hardware and human authority.</p>
              <p className="mt-3 font-semibold">Probability proposes. MathCore validates. Ledger remembers. Human authorizes. Battery is truth.</p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">“Battery is truth” is a research hypothesis about measuring device resource limits. Battery percentage is not joules.</p>
            </div>
            <div className="why-archon-disclaimer mt-4" role="note" aria-label="Research capability disclaimer">
              <strong>These are research objectives under active investigation, not established production capabilities.</strong>
              <p className="mt-2">Follow our experiments, inspect the mathematics and examine the evidence as Archon evolves.</p>
            </div>
            <ul className="why-archon-caveats mt-3" aria-label="Important research caveats">
              <li>Bit-exact replay across hardware is unproven.</li>
              <li>Local compute still consumes energy.</li>
              <li>UTF-8 byte lengths differ by script.</li>
              <li>Critical applications require independent validation.</li>
              <li>No claim is made that cloud systems structurally cannot implement similar features.</li>
            </ul>
            <nav className="why-archon-links mt-4 flex flex-wrap gap-3" aria-label="Explore Archon research">
              <a href={learnPageUrl}>Start the plain-language guide</a>
              <a href={`${evidencePageUrl}#december-20-runtime-overhead`}>Read dated evidence</a>
              <a href={`${labsPageUrl}#benchmark-lab`}>Open the model and benchmark labs</a>
              <a href={mathReferenceUrl}>Inspect the math guide</a>
            </nav>
          </section>

          <section id="learn-journey" className="portal-journey-nav mx-auto max-w-[1120px] px-5 py-3 md:px-12" aria-label="Five-step learning journey">
            <ol>
              <li><a href={`${learnPageUrl}#journey-discover`}>Discover</a></li>
              <li><a href={`${learnPageUrl}#journey-understand`}>Understand</a></li>
              <li><a href={`${learnPageUrl}#journey-experiment`}>One Triangle</a></li>
              <li><a href={`${learnPageUrl}#journey-inspect`}>Inspect</a></li>
              <li><a href={`${learnPageUrl}#journey-launch`}>Experiment</a></li>
            </ol>
            <a className="portal-journey-example" href={`${mathReferenceUrl}#g4lo-math`}>Try the 3–4–5 example</a>
          </section>

          <section id="two-tests-two-jobs" className="mx-auto my-4 max-w-[1120px] scroll-mt-8 px-5 md:px-12" aria-labelledby="two-tests-two-jobs-title">
            <div className="border border-morgan-line bg-morgan-panel p-5 sm:p-6">
              <p className="font-code text-[13px] uppercase tracking-[.14em] text-morgan-yellow">Inspect the output · check the answer separately</p>
              <h2 id="two-tests-two-jobs-title" className="mt-2 font-editorial text-2xl sm:text-3xl">Two tests, two different jobs.</h2>
              <p className="mt-3 max-w-3xl leading-7 text-morgan-muted">The local text generator shows a model proposal. The count-reading comparison checks a separate expected answer; the 3–4–5 example is an independent geometry fixture. Neither establishes general model capability.</p>
              <nav className="mt-3 flex flex-wrap gap-3" aria-label="Open the two research tests">
                <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#use-archon" onClick={focusTextDemo}>Try the local text generator</a>
                <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${mathReferenceUrl}#g4lo-math`}>Try the 3–4–5 example</a>
              </nav>
            </div>
          </section>

          <section id="use-archon" tabIndex={-1} className="portal-local-demo mx-auto max-w-[1120px] scroll-mt-24 px-5 py-8 md:px-12" aria-labelledby="use-title">
            <p className="font-code text-[13px] uppercase tracking-[.14em] text-morgan-yellow">Browser-local model · explicit user action</p>
            <h2 id="use-title" className="mt-2 font-editorial text-3xl sm:text-4xl">Try the local demo.</h2>
            <p className="mt-3 max-w-3xl leading-7 text-morgan-muted">The public 94,528-parameter BPE pilot is a small prose next-token experiment, not a general-purpose assistant. Its public model files load only after you choose Generate; this browser demo has no remote model fallback.</p>
            <div ref={localDemoSentinel} className="mt-5" data-testid="lazy-local-demo">
              {localDemoReady ? (
                <Suspense fallback={<div className="lab-load-placeholder" role="status">Loading the local demo…</div>}>
                  <PublicDemo />
                </Suspense>
              ) : (
                <button type="button" className="portal-primary-action" onClick={() => setLocalDemoReady(true)}>Load the local demo</button>
              )}
            </div>
            <p className="mt-3 text-sm leading-6 text-morgan-muted" data-testid="offline-shell-readiness">
              Offline shell: {offlineShellReadiness}. Model files are separate, user-triggered downloads and are not automatically cached.
            </p>
          </section>
          <aside id="home-holiday-stamp" className="home-holiday-stamp" aria-label="Seasonal artwork">
            <figure className="home-holiday-stamp-inner">
              <figcaption className="home-holiday-stamp-caption">Happy holidays · Morgan</figcaption>
              <picture className="home-holiday-stamp-frame">
                <source
                  media="(prefers-reduced-motion: no-preference)"
                  srcSet={`${import.meta.env.BASE_URL}assets/christmas-bigfoot-holiday.gif`}
                />
                <img
                  src={`${import.meta.env.BASE_URL}assets/christmas-bigfoot-holiday-still.webp`}
                  width="504"
                  height="506"
                  loading="lazy"
                  decoding="async"
                  alt="Holiday illustration of Bigfoot in a Santa hat and red scarf carrying a lit Morgan Company surfboard."
                />
              </picture>
            </figure>
          </aside>
        </main>
        <RouteFooter currentPage="home" />
      </div>
    );
  }
  return (
    <div id="top" className="archon-site min-h-[100dvh] bg-morgan-page text-morgan-ink">
      <a href="#main" className="sr-only z-50 rounded bg-morgan-blue px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">{text.skip}</a>
      <header className="site-header relative z-20 mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-3 py-3 sm:px-5 sm:py-5 md:px-12 lg:px-[7.4%]">
        <Mark />
        <nav aria-label={text.mainNavigation} className="site-header-research-nav">
          <a href={`${import.meta.env.BASE_URL}`} aria-current="page" data-testid="link-header-home">Home</a>
          <a href={evidencePageUrl} data-testid="link-header-research-testing">{text.researchTesting}</a>
          <a href={labsPageUrl}>Device lab</a>
          <a href={mathReferenceUrl}>Math guide</a>
          <SiteSearch />
        </nav>
        <div className="order-2 ml-auto flex shrink-0 items-center gap-2">
          <AccessibilitySettings portalRoot={legacyAccessibilityPortalRoot} />
        </div>
        <div className="portal-accessibility-overlay-root" ref={setLegacyAccessibilityPortalRoot} />
      </header>

      <main id="main" tabIndex={-1}>
        <section className="hero-section relative mx-auto max-w-[1440px] px-5 pb-8 pt-7 md:px-12 md:pb-12 md:pt-12 lg:px-[7.4%]" aria-labelledby="hero-title" data-testid="home-hero">
          <div className="home-intro">
            <p className="home-kicker font-code"><span aria-hidden="true" />{text.badge}</p>
            <h1 id="hero-title" className="hero-title">{learnContent.copy.tagline}</h1>
            <p className="home-positioning" data-testid="home-positioning">{presentation.positioning}</p>
            <p className="home-subtitle" data-testid="home-subtitle">{presentation.subtitle}</p>
            <p className="home-question" data-testid="home-question">{learnContent.copy.researchQuestion}</p>
            <p className="home-research-hypothesis" data-testid="home-research-hypothesis">
              <strong>{learnContent.copy.researchHypothesisLabel}:</strong> {learnContent.copy.researchHypothesis}
            </p>
            <div className="energy-goal" data-testid="energy-per-token-goal">
              <p className="energy-goal-title font-code">{text.goal}</p>
              <p className="energy-goal-copy">{text.goalText}</p>
            </div>
          </div>
        </section>

        <section
          id="why-be-excited-about-archon"
          lang="en"
          className="why-archon-section mx-auto my-5 max-w-[1120px] px-5 py-8 md:px-12"
          aria-labelledby="why-archon-title"
          data-testid="why-be-excited-about-archon"
        >
          <header className="why-archon-heading">
            <h2 id="why-archon-title" className="mt-2 font-editorial text-3xl sm:text-4xl">
              Why Be Excited About Archon?
            </h2>
            <p className="mt-4 max-w-3xl text-lg leading-7">
              What if AI belonged to you, worked offline, respected your battery,
              and could explain why its decisions were accepted or refused?
            </p>
          </header>
          <div className="why-archon-cards mt-6">
            <article className="why-archon-card" data-testid="why-archon-card-flight-recorder">
              <p className="why-archon-number">01</p>
              <h3>AI With a Flight Recorder</h3>
              <p>
                Imagine an offline AI assistant whose decisions can be inspected,
                replayed and challenged. From field inspections to remote
                research, Archon aims to make AI accountable rather than
                mysterious.
              </p>
            </article>
            <article className="why-archon-card" data-testid="why-archon-card-ownership">
              <p className="why-archon-number">02</p>
              <h3>Intelligence You Can Own</h3>
              <p>
                Imagine downloading specialized AI cartridges like classic
                video games. A magical companion, mathematics tutor or
                accessibility assistant that runs locally, respects defined
                rules and requires no per-token cloud fees.
              </p>
            </article>
            <article className="why-archon-card" data-testid="why-archon-card-bytes">
              <p className="why-archon-number">03</p>
              <h3>Intelligence Without a Tokenizer Tax</h3>
              <p>
                Imagine AI that reads languages, mathematics, code and
                structured data directly as bytes, dynamically allocating
                computational resources according to information complexity
                rather than a fixed vocabulary.
              </p>
            </article>
          </div>
          <div className="why-archon-closing mt-6">
            <h3 className="font-editorial text-2xl sm:text-3xl">
              Small by Design. Ambitious by Purpose.
            </h3>
            <p className="mt-3 max-w-3xl leading-7">
              Archon is exploring a different relationship between intelligence,
              mathematics, hardware and human authority.
            </p>
            <p className="mt-4 font-semibold text-morgan-cyan">
              Probability proposes. MathCore validates. Ledger remembers. Human
              authorizes. Battery is truth.
            </p>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-morgan-muted">
              “Battery is truth” is a research hypothesis about measuring
              device resource limits. Battery percentage is not joules.
            </p>
          </div>
          <div className="why-archon-disclaimer mt-5" role="note" aria-label="Research capability disclaimer">
            <strong>
              These are research objectives under active investigation, not
              established production capabilities.
            </strong>
            <p className="mt-2">
              Follow our experiments, inspect the mathematics and examine the
              evidence as Archon evolves.
            </p>
          </div>
          <ul className="why-archon-caveats mt-4" aria-label="Important research caveats">
            <li>Bit-exact replay across hardware is unproven.</li>
            <li>Local computation still consumes energy.</li>
            <li>UTF-8 byte lengths differ by script.</li>
            <li>Critical applications require independent validation.</li>
            <li>We do not claim cloud systems structurally cannot implement similar features.</li>
          </ul>
          <nav className="why-archon-links mt-5 flex flex-wrap gap-3" aria-label="Explore Archon research">
            <a href={`${evidencePageUrl}#current-research-plan`}>Read the evidence and research plan</a>
            <a href={`${labsPageUrl}#benchmark-lab`}>Open the model and benchmark labs</a>
            <a href={mathReferenceUrl}>Inspect the math guide</a>
          </nav>
        </section>

        <LearnJourney
          {...learnContent}
          language={language}
          links={{ lab: `${labsPageUrl}#device-study`, math: mathReferenceUrl, evidence: evidencePageUrl, demo: "#use-archon" }}
          onLaunchDemo={focusTextDemo}
        />
        <HomeG4loCalculatorGate />
        <section
          id="two-tests-two-jobs"
          className="mx-auto my-5 max-w-[1120px] scroll-mt-8 px-5 md:px-12"
          aria-labelledby="two-tests-two-jobs-title"
        >
          <div className="border border-morgan-line bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              Inspect the output · check the answer separately
            </p>
            <h2 id="two-tests-two-jobs-title" className="mt-2 font-editorial text-2xl sm:text-3xl">
              Two tests, two different jobs.
            </h2>
            <p className="mt-3 max-w-3xl leading-7 text-morgan-muted">
              The local text generator shows a model proposal. The count-reading
              comparison checks a separate expected answer; the 3–4–5 example
              is an independent geometry fixture. Neither establishes general
              model capability.
            </p>
            <nav className="mt-4 flex flex-wrap gap-3" aria-label="Open the two research tests">
              <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#use-archon">
                Try the local text generator
              </a>
              <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href="#g4lo-math">
                Try the 3–4–5 example
              </a>
            </nav>
          </div>
        </section>

        <section
          id="support-the-project"
          lang="en"
          className="support-project-section mx-auto my-5 max-w-[1120px] px-5 py-8 md:px-12"
          aria-labelledby="support-project-title"
          data-testid="support-the-project"
        >
          <header className="support-project-heading">
            <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-yellow">
              Research sponsorship · strategic partnerships
            </p>
            <h2 id="support-project-title" className="mt-2 font-editorial text-3xl sm:text-4xl">
              Support the Project
            </h2>
          </header>

          <section className="support-project-subsection mt-6" aria-labelledby="complementing-intelligence-title">
            <h3 id="complementing-intelligence-title" className="font-editorial text-2xl">
              Complementing Intelligence, Not Competing With It
            </h3>
            <p className="mt-3">
              Archon explores complementary infrastructure around probabilistic
              models. The proposed architecture and potential advantages remain
              research hypotheses, not verified integrations or production
              capabilities.
            </p>
            <p className="mt-3">
              We welcome research sponsorship and technical partnerships for
              investigation and validation.
            </p>
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              Research sponsorship supports research and validation, not an
              equity solicitation. This site does not process or accept payments.
            </p>
            <details className="mt-4 border-y border-morgan-line py-3">
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
                Read the full research thesis and proposed architecture
              </summary>
              <div className="pt-3">
            <p className="mt-3">
              Archon&apos;s thesis does not depend on outperforming established
              open-weight models like Qwen or Llama. Instead, it treats those
              models as interchangeable proposal layers—shifting the proposition
              from competing with foundation-model labs to building complementary
              infrastructure that makes their outputs usable and accountable.
            </p>
            <p className="mt-3">
              A quantized language model paired with a JSON schema validator can
              enforce syntax, but structural validity alone does not establish
              mathematical correctness, execution authority, resource
              efficiency, or reproducibility. Archon investigates the
              deterministic infrastructure around probabilistic models:
            </p>
            <ul className="support-project-principles mt-4">
              <li><strong>Deterministic validation (MathCore):</strong> Mathematical verification of proposed outputs before execution.</li>
              <li><strong>Explicit human authority (ProofGate):</strong> Clear boundaries separating model proposals from authorized actions.</li>
              <li><strong>Replayable evidence (Ledger):</strong> Append-only, independently auditable execution records.</li>
              <li><strong>Resource-aware execution:</strong> Bounded compute and energy budgets for consumer hardware.</li>
              <li><strong>Modular skill cartridges:</strong> Specialized capabilities that swap in without retraining the base model.</li>
              <li><strong>Offline-first deployment:</strong> Local inference without cloud dependence.</li>
            </ul>
            <p className="mt-4">
              Within this architecture, existing open-weight models are
              potential participants rather than competitors. Archon&apos;s
              experimental model provides a controlled testbed for studying
              these principles at the architecture and learning levels, while
              G4LO and Anchor explore their application at the runtime and
              governance levels.
            </p>
            <p className="mt-4">
              The opportunity is not necessarily owning the largest model—it is
              building the verification and execution infrastructure that makes
              intelligence from multiple providers more reliable, auditable,
              and deployable. We welcome research sponsorship and strategic
              partnerships to investigate, validate, and develop these
              possibilities.
            </p>
            <p className="mt-3">
              We also welcome technical partnerships for focused research and
              validation.
            </p>
              </div>
            </details>
          </section>

          <aside
            id="support-portfolio-audit-card"
            className="support-portfolio-audit"
            aria-labelledby="support-portfolio-audit-title"
          >
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              Supporting engineering evidence · 17 December 2026 UTC
            </p>
            <h3 id="support-portfolio-audit-title" className="mt-2 font-editorial text-xl">
              Cross-repository test-count audit
            </h3>
            <p className="mt-2">
              1,923 of 1,925 executed cases passed (99.90%); 2 failed, 3
              skipped, and 1 todo across 1,929 discovered cases.
              These selected runs are not unique coverage or model accuracy,
              and do not establish commercial readiness.
            </p>
            <a
              href={`${evidencePageUrl}#portfolio-test-count-audit`}
              className="mt-2 inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4"
            >
              Review the dated audit and its limitations
            </a>
          </aside>

          <details className="mt-5 border-y border-morgan-line py-3">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
              View the proposed architecture, evidence limits, and research opportunity
            </summary>
          <div className="pt-3">
          <section className="support-project-subsection mt-7" aria-labelledby="model-agnostic-architecture-title">
            <h3 id="model-agnostic-architecture-title" className="font-editorial text-2xl">
              Proposed Model-Agnostic Architecture
            </h3>
            <p className="support-architecture-status mt-3">
              <strong>Status:</strong> Proposed research architecture, not a
              claim of completed third-party integrations.
            </p>
            <p className="support-project-table-hint mt-2">
              Scroll horizontally to view all three architecture columns.
            </p>
            <div
              className="support-architecture-scroll mt-2"
              role="region"
              aria-label="Scrollable model architecture table"
              tabIndex={0}
            >
              <table className="support-architecture-table">
                <caption className="sr-only">
                  Proposed Model-Agnostic Architecture: layer, role, and components or targets
                </caption>
                <colgroup>
                  <col className="support-layer-column" />
                  <col className="support-role-column" />
                  <col className="support-targets-column" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Layer</th>
                    <th scope="col">Role</th>
                    <th scope="col">Components / Targets</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">Model Layer</th>
                    <td>Probabilistic proposal generation</td>
                    <td>Open-weight models (Qwen, Llama), Archon experimental models</td>
                  </tr>
                  <tr>
                    <th scope="row">Governance &amp; Runtime Layer</th>
                    <td>Validation, authority, and accounting</td>
                    <td>G4LO, Anchor, MathCore, ProofGate, Ledger, resource budgets</td>
                  </tr>
                  <tr>
                    <th scope="row">Application Layer</th>
                    <td>Local execution environments</td>
                    <td>Edge apps, agentic systems, interactive simulations, offline workflows</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <aside className="support-evidence-status mt-5" aria-labelledby="support-evidence-status-title">
            <h3 id="support-evidence-status-title" className="font-semibold">
              Evidence status and limits
            </h3>
            <ul className="mt-2">
              <li>Schema validation checks structure; it does not establish that a claim is true.</li>
              <li>MathCore checks specified mathematical contracts, not arbitrary truth.</li>
              <li>Ledger audit and replay depend on implemented, persistent, and tested records.</li>
              <li>Resource and energy budgets require defined hardware inputs and actual measurements.</li>
              <li>Cartridges and external model integrations remain research targets unless verified in a tested integration.</li>
            </ul>
          </aside>

          <section className="support-project-subsection mt-7" aria-labelledby="support-project-wedge-title">
            <h3 id="support-project-wedge-title" className="font-editorial text-2xl">
              Where the Wedge Exists
            </h3>
            <p className="mt-3">
              If external models can integrate cleanly into this governance
              layer, every improvement in upstream open-weight intelligence
              strengthens the ecosystem rather than obsoleting it.
            </p>
            <p className="mt-3">
              Any durable moat would come from validated mathematical contracts,
              reusable runtime integrations, accumulated experimental evidence,
              and developer adoption—not from owning a standalone schema
              validator or a single open-source model. Those advantages remain
              research hypotheses until benchmarked against existing agentic
              harnesses and validation frameworks.
            </p>
            <p className="support-project-closing mt-4">
              Don&apos;t compete with the intelligence layer. Build the
              infrastructure that makes intelligence accountable, deployable,
              and more valuable.
            </p>
          </section>
          </div>
          </details>

          <nav className="support-project-links mt-5" aria-label="Explore research and project source">
            <a href={`${evidencePageUrl}#current-research-plan`}>Read the evidence and research plan</a>
            <a href={`${labsPageUrl}#benchmark-lab`}>Explore the Device Lab</a>
            <a href={mathReferenceUrl}>Inspect the math guide</a>
            <a href={repo}>Open the public project repository</a>
          </nav>
        </section>

        <details
          id="current-home-research"
          lang="en"
          className="mx-auto my-5 max-w-[1120px] scroll-mt-8 px-5 md:px-12"
          aria-labelledby="earlier-home-research-summary"
          data-testid="current-home-research"
        >
          <summary id="earlier-home-research-summary" className="flex min-h-11 cursor-pointer items-center rounded-sm border border-morgan-line bg-morgan-panel px-4 py-2 font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            Earlier December research notes, evidence, and artwork
          </summary>
          <div className="rounded-sm border border-morgan-cyan/60 bg-morgan-panel p-5 sm:p-7" data-testid="home-historical-status">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              Historical status snapshot · 17 December 2026
            </p>
            <h2 id="latest-status-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              Earlier status summary
            </h2>
            <aside className="tuna-checkpoint mt-4" aria-labelledby="tuna-checkpoint-title" data-testid="tuna-approved-checkpoint">
              <figure className="tuna-checkpoint-art">
                <img
                  src={`${import.meta.env.BASE_URL}assets/tuna-approved-website-checkpoint.png`}
                  alt="Pixel-art cat and flower with the words “Tuna Approved”."
                  width="1536"
                  height="1024"
                  loading="lazy"
                  decoding="async"
                />
                <figcaption>Tuna approved for today’s website-fixes checkpoint.</figcaption>
              </figure>
              <div>
                <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-yellow">
                  18 December 2026 · Historical website-fix status
                </p>
                <h3 id="tuna-checkpoint-title" className="mt-2 text-lg font-bold">
                  Full-site language work was in progress
                </h3>
                <p className="mt-2 leading-6 text-morgan-muted">
                  Shared route elements followed the selected language. Reviewed translations
                  for detailed Home, Evidence, Labs, and Math content were still in progress at that checkpoint.
                </p>
              </div>
            </aside>
            <ul className="mt-3 space-y-2 leading-6 text-morgan-muted">
              <li><strong>17 December:</strong> 1,923/1,925 selected portfolio test executions passed; this is not unique coverage, model accuracy, or commercial readiness. <a className="text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}#portfolio-test-count-audit`}>Read the audit</a>.</li>
              <li><strong>16 December:</strong> public BPE diagnostic answer accuracy was 0/100, with 77/100 raw-output agreement; these are distinct measures. <a className="text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}#december-16-correctness-audit`}>Read the correctness record</a>.</li>
              <li><strong>15 December:</strong> host medians of 21.18 ms (F32) and 20.44 ms (INT8-stored) did not establish a meaningful speedup; the 55-checkpoint queue remained locked. <a className="text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}#current-research-plan`}>Read the 15 December plan snapshot</a>.</li>
              <li><strong>13 December:</strong> the frozen 11-seed validation record remains 395/528 exact, 132/264 pairs, and 2 numeric unknown outputs; it is not a fresh test. <a className="text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}#december-13-validation`}>Open the dated baseline</a>.</li>
            </ul>
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              These runs measure neither unique test coverage nor model
              accuracy, and do not establish commercial readiness.
            </p>
            <p id="static-evidence" className="mt-3 border-l-4 border-morgan-line pl-3 text-sm leading-6 text-morgan-muted">
              <strong>Historical baseline · 4 December 2026:</strong> 19/20 raw BPE completions agreed; agreement is not correctness. <a className="text-morgan-cyan underline underline-offset-4" href={`${labsPageUrl}#historical-baseline`}>Review the full comparison</a>.
            </p>
            <p className="mt-3 text-sm leading-6 text-morgan-muted">
              Physical iPhone/Safari behavior, VoiceOver, energy, battery, and thermal measurements remain unknown.
            </p>
          </div>
          <details className="mt-3 rounded-sm border border-morgan-line bg-morgan-panel px-4 py-2">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
              Expand full December research notes and infographics
            </summary>
            <div className="pt-3">
          <div className="rounded-sm border border-morgan-cyan/60 bg-morgan-panel p-5 sm:p-7">
            <p className="font-code text-xs uppercase tracking-[.14em] text-morgan-yellow">
              Historical research update · 16 December 2026
            </p>
            <h2 id="current-home-research-title" className="mt-2 text-2xl font-bold sm:text-3xl">
              Historical model drift and research checkpoint
            </h2>
            <div className="mt-2 grid gap-4 sm:grid-cols-[minmax(0,1fr)_13rem] sm:items-start">
              <p className="max-w-3xl leading-7 text-morgan-muted">
                Learning quality and efficient computation are equally necessary.
                The 11-seed report is validation-only; the ragged result is a
                reconstructed CPU reference. No physical-device energy or
                performance result is available.
              </p>
              <figure className="december-update-figure mx-auto w-full max-w-[13rem]">
                <img
                  src={`${import.meta.env.BASE_URL}assets/december-update-bigfoot.webp`}
                  alt="Bigfoot carries the Morgan Company sign in a Santa hat, with holiday lights and a pink moth."
                  width="2048"
                  height="1890"
                  loading="lazy"
                  decoding="async"
                />
                <figcaption>December update artwork</figcaption>
              </figure>
            </div>
            <div className="mt-4 border border-morgan-line bg-morgan-page p-4 text-sm leading-6 text-morgan-muted" data-testid="historical-inference-profile">
              <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-yellow">Historical path finding · 16 December</p>
              <p className="mt-2" data-testid="december-16-host-drift-summary">
                16 December host reproduction: 77/100 complete F32 and
                INT8-stored token sequences matched, while 23 changed. Exact
                fixture-answer scoring was 0/100 for both variants and for a
                bounded block-only INT8 intervention. This is diagnostic
                synthetic validation, not an untouched final test.
              </p>
              <p className="mt-2">
                The public BPE inference path does not call a ragged segment
                reducer. Five-run host warm medians were 21.18 ms (F32) and
                20.44 ms (INT8-stored). The 0.74 ms difference is not evidence
                of a meaningful speedup, and five repeats provide no uncertainty
                estimate. The independent Python path measured
                19.45 ms warm, with 18.43 ms in model forward calls.
              </p>
              <p className="mt-2">
                These are host profiles, not browser-stage, iPhone, energy,
                or peak-memory results. Evidence available in that snapshot did not justify a
                ragged kernel optimization. The Amdahl explorer uses
                hypothetical assumptions only.
              </p>
              <a className="mt-2 inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${import.meta.env.BASE_URL}#efficiency-of-intelligence`}>Open the hypothetical Amdahl explorer</a>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <article className="border border-morgan-line p-4">
                <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-cyan">Track A · Learning</p>
                <p className="mt-2 text-sm leading-6">395/528 exact validation answers across 11 seeds; 132/264 complete pairs; two numeric outputs for unknown values. Seed 55’s historical held-out score remains 7/10; its completed 600-step investigative reproduction matches the archived hashes. No fresh test or separate baseline retraining is verified.</p>
              </article>
              <article className="border border-morgan-line p-4">
                <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-cyan">Track B · Computation</p>
                <p className="mt-2 text-sm leading-6">Reconstructed JavaScript CPU ragged reference: 15/15 fixtures, 7/7 hardening suites, and 256,296 packed bytes versus 526,336 dense bytes for one defined workload. No compiled WASM SIMD kernel, real WebGPU result, or iPhone evidence exists.</p>
              </article>
            </div>
            <section
              id="research-infographic-placement"
              className="research-infographic-card mt-5 p-4 sm:p-5"
              aria-labelledby="research-infographic-title"
              data-testid="research-infographic-placement"
            >
              <figure className="research-infographic-figure" aria-labelledby="research-infographic-caption">
                <img
                  className="research-infographic-image"
                  src="/assets/archon-llm-research-infographic.png"
                  alt="Archon LLM research infographic showing research priorities, a controlled training method, proposed research directions, historical prototype evidence, and a human-governed validation doctrine. A full text equivalent follows."
                  width={1536}
                  height={1024}
                  loading="lazy"
                  decoding="async"
                />
                <figcaption id="research-infographic-caption">
                  Historical prototype infographic.{" "}
                  <a href="/assets/archon-llm-research-infographic.png">
                    Open the original-size image
                  </a>
                  .
                </figcaption>
              </figure>
              <div className="research-infographic-text">
                <p className="research-infographic-kicker">Accessible text equivalent</p>
                <h3
                  id="research-infographic-title"
                  className="mt-2 text-xl font-bold"
                >
                  Research priorities and historical prototype evidence
                </h3>
                <dl className="research-infographic-data mt-3">
                  <div>
                    <dt>Research priorities</dt>
                    <dd>
                      Local-first inference; respect physical resource limits;
                      independent deterministic mathematical validation; and
                      human authority over whether research advances, iterates,
                      or stops.
                    </dd>
                  </div>
                  <div>
                    <dt>Training methodology · proposed reference</dt>
                    <dd>
                      A controlled incremental sequence: small controlled
                      datasets, tiny experimental models, multi-seed validation
                      (for example, 11 seeds), one changed variable, then
                      quantization and comparison.
                    </dd>
                  </div>
                  <div>
                    <dt>Research directions · proposed</dt>
                    <dd>
                      Direct UTF-8 versus a BPE control, ragged tensor shapes,
                      SIMD acceleration on mobile ARM devices, and appropriate
                      abstention for unknown answers. These are research
                      directions, not claims of a compiled SIMD kernel or
                      physical-device results.
                    </dd>
                  </div>
                  <div>
                    <dt>13 December · frozen validation only</dt>
                    <dd>
                      395/528 exact raw answers (74.8%), 132/264 complete pairs
                      (50%), and two numeric outputs for unknown values across
                      11 seeds. This split informed checkpoint selection; it is
                      not a fresh held-out test.
                    </dd>
                  </div>
                  <div>
                    <dt>4 December · historical host prototype comparison</dt>
                    <dd>
                      F32 reference file: 384,120 bytes. Experimental
                      INT8-stored file: 108,472 bytes (71.8% smaller). The
                      original host PyTorch CPU comparison matched 19/20 raw
                      completions; output agreement and storage size are not
                      accuracy. The browser dequantizes stored weights for
                      floating-point computation.
                    </dd>
                  </div>
                  <div>
                    <dt>Core doctrine · principle, not a complete implementation</dt>
                    <dd>
                      Probability proposes; MathCore validates; Ledger remembers;
                      a human authorizes. This doctrine diagram does not claim
                      that the complete architecture is implemented.
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="research-infographic-disclaimers mt-4">
                <p><strong>Latest website audit:</strong> pending.</p>
                <p><strong>Physical iPhone validation:</strong> pending.</p>
                <p><strong>Future 2B target:</strong> proposed and untrained; no 2B checkpoint exists.</p>
              </div>
            </section>
            <section
              id="hybrid-seed-infographic"
              className="research-infographic-card mt-5 p-4 sm:p-5"
              aria-labelledby="hybrid-seed-infographic-title"
              data-testid="hybrid-seed-infographic"
            >
              <figure
                className="research-infographic-figure"
                aria-labelledby="hybrid-seed-infographic-caption"
              >
                <img
                  className="research-infographic-image"
                  src="/assets/archon-hybrid-blt-g4lo-seed-research.png"
                  alt="Proposed Archon hybrid BLT and G4LO seed research infographic. It shows a planned byte-level training pipeline, matched seed and patching-method comparisons, and historical non-hybrid baseline evidence. Results are pending; a full text equivalent follows."
                  width={1536}
                  height={1024}
                  loading="lazy"
                  decoding="async"
                />
                <figcaption id="hybrid-seed-infographic-caption">
                  Proposed hybrid experiment · results pending.{" "}
                  <a href="/assets/archon-hybrid-blt-g4lo-seed-research.png">
                    Open the original-size image
                  </a>
                  .
                </figcaption>
              </figure>
              <div className="research-infographic-text">
                <p className="research-infographic-kicker">
                  Accessible text equivalent · proposed study
                </p>
                <h3
                  id="hybrid-seed-infographic-title"
                  className="mt-2 text-xl font-bold"
                >
                  Hybrid BLT / G4LO seed research · not run
                </h3>
                <dl className="research-infographic-data mt-3">
                  <div>
                    <dt>Purpose and planned seed arm</dt>
                    <dd>
                      Test whether BLT-inspired byte-level methods can work
                      alongside G4LO validation. Seeds 77, 88, 99, 101, and 111
                      are proposed for the hybrid arm, each with a matched
                      non-hybrid control. No hybrid training has run.
                    </dd>
                  </div>
                  <div>
                    <dt>Proposed pipeline · not integrated</dt>
                    <dd>
                      Raw UTF-8 bytes → BLT-inspired entropy patches → Archon
                      proposal → independent MathCore validation → ProofGate
                      decision (STOP / ITERATE / UNLOCK) → Ledger evidence →
                      human review. This is a research diagram, not an
                      implemented end-to-end system or an authorization.
                    </dd>
                  </div>
                  <div>
                    <dt>Proposed matched comparison</dt>
                    <dd>
                      Compare a BPE control, fixed byte patches, BLT-inspired
                      dynamic patches, and G4LO-constrained patches. Hold the
                      corpus, split, architecture, training budget, context
                      limits, and shared settings constant; change one
                      intervention at a time. The exact entropy signal and
                      patch rule remain unregistered. Shannon-entropy patching
                      is not implemented.
                    </dd>
                  </div>
                  <div>
                    <dt>Historical baseline · not hybrid evidence</dt>
                    <dd>
                      The frozen 11-seed validation baseline is 395/528 exact
                      answers, 132/264 complete pairs, and two numeric outputs
                      for unknown values. It predates this proposed experiment,
                      informed checkpoint selection, and is neither a fresh
                      held-out test nor a hybrid result.
                    </dd>
                  </div>
                  <div>
                    <dt>Measures proposed for preregistration</dt>
                    <dd>
                      Correct complete answers, complete pairs, false numeric
                      answers on unknown or unanswerable cases, generation
                      latency, and memory. Energy requires actual device
                      measurements; no energy or physical iPhone results are
                      available.
                    </dd>
                  </div>
                  <div>
                    <dt>Governance and current status</dt>
                    <dd>
                      No hybrid performance claims yet. The local event
                      hash-chain is not tamper-proof; the proposed Ledger is
                      not an authenticated record. Human authorization and
                      integrated MathCore / ProofGate / Ledger execution are
                      absent. The 55-checkpoint continuation queue remains
                      locked pending approved preregistration and compute
                      budget.
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="research-infographic-disclaimers mt-4">
                <p><strong>Hybrid status:</strong> proposed; results pending; not authorized or run.</p>
                <p><strong>Physical iPhone validation:</strong> pending.</p>
                <p><strong>55-checkpoint queue:</strong> locked.</p>
              </div>
            </section>
            <p className="mt-4 max-w-3xl text-sm leading-6 text-morgan-muted">
              Ablation Engine v0.1 is a research schema only: H001–H005 remain
              untested, and ABL-0001 is still unregistered, unauthorized, and
              not run.
            </p>
            <p className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              <a className="min-h-11 text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}#current-research-plan`}>Read the 15 December research-plan snapshot and evidence</a>
              <a className="min-h-11 text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}#ablation-engine-2026-12-14`}>Read the 14 December Ablation Engine draft</a>
              <a className="min-h-11 text-morgan-cyan underline underline-offset-4" href={`${labsPageUrl}#device-study`}>Open the D001 iPhone notebook</a>
            </p>
          </div>
            <section
              id="consolidation-checkpoint-2026-12-15"
              className="mt-4 border border-morgan-cyan/50 bg-morgan-page p-4"
              aria-labelledby="home-consolidation-checkpoint-title"
              data-testid="home-consolidation-checkpoint-2026-12-15"
            >
              <p className="font-code text-xs uppercase tracking-[.12em] text-morgan-yellow">
                15 December consolidation · no new engine
              </p>
              <h3 id="home-consolidation-checkpoint-title" className="mt-2 text-lg font-bold">
                Keep validation, measurement, and authorization distinct
              </h3>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                AnchorCore and FileAnchorLedger exist locally but are not the
                browser inference path; MathCore, ProofGate, and Watch are not
                integrated from G4LO here. Existing triangle checks are bounded
                software substitutes. The public BPE path has no ragged reducer,
                so lower-level optimization remains deferred.
              </p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                The D001 protocol is for a user to run on a physical iPhone.
                Compare F32 and INT8-stored under identical offline workloads;
                preserve repeated cold/warm samples and report median/range.
                Output agreement is not accuracy, and battery/time are not joules.
              </p>
              <p className="mt-2 text-sm leading-6 text-morgan-muted">
                Hybrid comparisons for seeds 77, 88, 99, 101, and 111 remain
                proposed; held-out data stays isolated and the 55-checkpoint
                queue stays locked. The counted 2,013,399,040-parameter target
                remains untrained; theoretical weight-only byte counts are not
                file size or memory measurements.
              </p>
              <a className="mt-2 inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${labsPageUrl}#device-study`}>
                Open the D001 protocol and manual recorder
              </a>
            </section>
            </div>
          </details>
        </details>

        <details className="mx-auto my-3 max-w-[1120px] px-5 md:px-12">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-morgan-cyan underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
            Historical evidence · 4 December 2026
          </summary>
        <section className="home-evidence mx-auto max-w-[1440px] px-5 py-5 md:px-12 lg:px-[7.4%]" aria-labelledby="home-evidence-title" data-testid="home-evidence-status">
          <div className="home-evidence-heading">
            <h2 id="home-evidence-title" className="font-code">{presentation.evidenceTitle}</h2>
            <span className="font-code" aria-hidden="true">03 / STATUS</span>
          </div>
          <dl className="home-evidence-list">
            {presentation.evidence.map((item) => (
              <div className="home-evidence-item" key={item.label} aria-describedby={item.footnote ? "home-evidence-note" : undefined}>
                <dt className="font-code">{item.label}</dt>
                <dd><strong>{item.value}</strong><span>{item.detail}</span></dd>
              </div>
            ))}
          </dl>
          <p id="home-evidence-note" className="home-evidence-note">
            {presentation.evidenceNote}
            {(language === "en-US" || language === "en-GB") && (
              <>
                {" "}
                <span data-route-copy="home.pilotEvidenceNote">{routeCopy.home.pilotEvidenceNote}</span>
                {" "}
                <a className="underline underline-offset-4" href={`${evidencePageUrl}#direct-utf8-postmortem`} data-testid="direct-utf8-explainer-link">
                  {routeCopy.home.pilotEvidenceLink}
                </a>
              </>
            )}
          </p>
        </section>
        </details>

        <section
          id="efficiency-of-intelligence"
          lang="en"
          aria-labelledby="efficiency-title"
          className="mx-auto max-w-[1120px] scroll-mt-8 space-y-6 px-5 py-10 md:px-12"
          data-testid="efficiency-of-intelligence"
        >
          <header className="max-w-3xl space-y-3">
            <p className="font-code text-xs uppercase tracking-[.16em] text-morgan-yellow">
              Research direction
            </p>
            <h2 id="efficiency-title" className="font-editorial text-3xl">
              Efficiency of Intelligence
            </h2>
            <p className="text-lg leading-7">
              How much reliable intelligence can we produce within a finite
              computational and energy budget? Learning quality and efficient
              computation are equally necessary; neither can stand in for the
              other.
            </p>
          </header>

          <div className="grid gap-4 md:grid-cols-2" data-testid="efficiency-tracks">
            <article
              className="space-y-4 rounded-lg border border-morgan-line bg-[#0b0e11] p-5 text-[#f4f4f4] sm:p-6"
              data-testid="card-efficiency-learning"
            >
              <p className="font-code text-xs uppercase tracking-[.14em] text-[#fff28a]">
                Track A · Learning
              </p>
              <h3 className="font-editorial text-2xl text-white">
                Improve what the model learns
              </h3>
              <p>
                Keep the direct UTF-8 counting pilot, frozen data splits, seed
                roles, and historical held-out results separate from new
                development experiments.
              </p>
              <div className="rounded border border-[#546a76] bg-[#10212b] p-4">
                <h4 className="font-semibold text-[#fff28a]">
                  Eleven-seed validation record
                </h4>
                <p className="mt-2 text-sm leading-6">
                  The recorded development-only run covers 11 seeds on the
                  frozen 48-record validation split: 395/528 exact answers,
                  132/264 complete pairs, and 2 numeric answers for unknown
                  values. The manifest states `split=validation` and
                  `heldout_test_used=false`. This split informed checkpoint
                  selection, so these results are exploratory—not a fresh test
                  or a generalization claim.
                </p>
              </div>
              <div className="rounded border border-[#546a76] bg-[#10212b] p-4">
                <h4 className="font-semibold text-[#fff28a]">
                  Proposed continuation · not run
                </h4>
                <p className="mt-2 text-sm leading-6">
                  Evaluate all 11 seeds at 600, 900, 1,200, 1,800, and 2,400
                  steps: 55 proposed checkpoints and 26,400 total training
                  steps if each run follows one consistent schedule. Preserve
                  optimizer and RNG state. Historical held-out data stays
                  frozen; reserve a fresh final test until choices are locked.
                </p>
              </div>
              <p>
                Historical selected test score for Seed 55:{" "}
                <strong>7/10 complete pairs</strong> on the synthetic
                benchmark. Across the six historical seeds, 0/6 met the
                preregistered 9/10-pair target with no invented missing value.
                This is a bounded task result, not general-purpose model
                performance.
              </p>
              <a className="inline-flex min-h-11 items-center text-morgan-cyan underline underline-offset-4" href={`${evidencePageUrl}#three-seed-gate`}>Read the proposed three-seed decision gate</a>
              <details className="rounded border border-[#546a76] p-4">
                <summary className="cursor-pointer font-semibold text-[#fff28a] underline underline-offset-4 focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-[#fff28a]">
                  Seed 55 validation score and matching reproduction hashes
                </summary>
                <p className="mt-3 text-sm leading-6">
                  On the same 48-record development split, Seed 55 scored
                  43/48 exact answers and 19/24 complete pairs. The
                  preregistered reproduction matched the historical start
                  checkpoint, selected checkpoint, and selection record
                  byte-for-byte. Its reproduction is evidence of artifact
                  reproducibility, not an independent test.
                </p>
                <dl className="mt-3 grid gap-3 text-sm">
                  <div>
                    <dt className="font-semibold">Start checkpoint · SHA-256</dt>
                    <dd className="break-all font-mono">
                      a5d9871aac556ab37415780fcda6a6f027d6fc474b7aa06075a187fc517fa93a
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Selected checkpoint · SHA-256</dt>
                    <dd className="break-all font-mono">
                      71b5e0fa9ec2033fec2bd4b0688b6ebeeac243c0d69767b0fbe592573b0d50c4
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Selection record · SHA-256</dt>
                    <dd className="break-all font-mono">
                      efa7f82aefe228d1ac9a4336ab248d605426f79947123d8ccef9d417ef61e3e7
                    </dd>
                  </div>
                </dl>
              </details>
            </article>

            <article
              className="space-y-4 rounded-lg border border-morgan-line bg-[#0b0e11] p-5 text-[#f4f4f4] sm:p-6"
              data-testid="card-efficiency-computation"
            >
              <p className="font-code text-xs uppercase tracking-[.14em] text-[#fff28a]">
                Track B · Computation
              </p>
              <h3 className="font-editorial text-2xl text-white">
                Spend computation carefully
              </h3>
              <p>
                Compare direct UTF-8 byte processing with matched workloads,
                model budgets, output checks, and resource measurements. A
                patch boundary is not evidence that its answer is correct.
              </p>
              <ul className="list-disc space-y-2 pl-5 leading-6">
                <li>
                  <strong>Fixed patches:</strong> a deterministic byte-length
                  baseline.
                </li>
                <li>
                  <strong>Byte novelty:</strong> a causal novelty-fraction
                  boundary rule; it is not Shannon entropy or learned
                  predictive uncertainty.
                </li>
                <li>
                  <strong>Shannon entropy:</strong> a separate proposed rule
                  using a causal byte-probability distribution
                  (H = −Σ p log₂ p). It is not implemented in the ragged CPU
                  reference.
                </li>
              </ul>
              <div className="rounded border border-[#546a76] bg-[#10212b] p-4">
                <h4 className="font-semibold text-[#fff28a]">
                  Reconstructed ragged CPU fixture
                </h4>
                <p className="mt-2 text-sm leading-6">
                  CPU reference acceptance: <strong>15/15</strong> fixtures;
                  hardening: <strong>7/7</strong> suites. In one workload
                  (8 sequences, 64 patches, 1,000 rows, float32, feature width
                  64), packed allocation used <strong>256,296 bytes</strong>{" "}
                  versus <strong>526,336 bytes</strong> for dense masked
                  storage—51.3% fewer allocated bytes. The scalar oracle
                  comparison had zero maximum absolute difference. These are
                  fixture results, not full-model inference or energy results.
                </p>
              </div>
              <ul className="list-disc space-y-2 pl-5 leading-6">
                <li>
                  <strong>CPU:</strong> measured scalar and JavaScript
                  unrolled reference representations for this Node workload.
                </li>
                <li>
                  <strong>WASM SIMD:</strong> no compiled ragged SIMD kernel;
                  unsupported and not measured.
                </li>
                <li>
                  <strong>WebGPU:</strong> no real device adapter or ragged
                  kernel was exercised; mock adapters checked fallback only.
                </li>
              </ul>
            </article>
          </div>

          <EfficiencyCalculator />
          <AmdahlExplorer />

          <article className="rounded-lg border border-morgan-line bg-[#10212b] p-5 text-[#f4f4f4] sm:p-6">
            <h3 className="font-editorial text-xl text-[#fff28a]">
              From local computation to governed action
            </h3>
            <p className="mt-2 leading-6">
              The goal is offline inference on a physical iPhone after explicit
              loading and hash verification of local weights, with clear
              interruption and recovery behavior and no silent cloud fallback.
              A model can propose; MathCore and ProofGate must validate; a
              trusted human must authorize the exact change before any Ledger
              commit. The browser prototype does not prove this production
              path.
            </p>
            <p className="mt-2 leading-6">
              Physical iPhone/Safari, VoiceOver, device performance, battery,
              thermal behavior, and measured joules remain unverified. Never
              convert battery percentage or elapsed time into an energy
              measurement.
            </p>
          </article>

          <p className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <a
              className="underline underline-offset-4 focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-4"
              href="https://github.com/brogrizzly/archon-llm/blob/research/ragged-cpu-v0/docs/research/2026-12-12-efficiency-of-intelligence.md"
            >
              Research methodology
            </a>
            <a
              className="underline underline-offset-4 focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-4"
              href="https://github.com/brogrizzly/archon-llm/blob/research/ragged-cpu-v0/docs/research/2026-12-12-ragged-cpu-reference-evidence.md"
            >
              CPU reference evidence
            </a>
            <a
              className="underline underline-offset-4 focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-4"
              href="https://github.com/brogrizzly/archon-llm/blob/research/ragged-cpu-v0/docs/research/2026-12-12-byte-patching-runtime-roadmap.md"
            >
              Byte patching roadmap
            </a>
            <a
              className="underline underline-offset-4 focus-visible:outline focus-visible:outline-3 focus-visible:outline-offset-4"
              href={labsPageUrl}
            >
              Open Device Lab
            </a>
          </p>
        </section>

        <div lang="en">
        <section id="use-archon" tabIndex={-1} className="scroll-mt-24 mx-auto max-w-[1440px] px-5 py-16 md:px-12 md:py-24 lg:px-[7.4%]" aria-labelledby="use-title">
          <div className="layer-transition layer-transition-lab" data-testid="interactive-layer-label">
            <span className="font-code">LAB / USER-TRIGGERED</span>
            <p>Interactive tools load when you reach them; model files still require a separate, explicit choice.</p>
          </div>
          <div className="release-panel overflow-hidden border border-morgan-line bg-morgan-panel">
            <div className="border-b border-morgan-line px-5 py-7 sm:px-8 sm:py-9 md:px-10 md:py-11">
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
                <div>
                  <p className="mb-3 inline-flex items-center gap-2 font-code text-[12px] uppercase tracking-[.2em] text-morgan-yellow">
                     <Code2 size={16} /> The live text demo
                  </p>
                  <h2 id="use-title" className="font-editorial text-4xl tracking-[-.045em] sm:text-5xl">
                     Browser-local text generator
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
            <div ref={localDemoSentinel} data-testid="lazy-local-demo">
              {localDemoReady ? (
                <Suspense fallback={<div className="lab-load-placeholder" role="status">Loading browser-local inference controls…</div>}>
                  <PublicDemo />
                  <EvidencePilotPreview />
                </Suspense>
              ) : (
                <div className="lab-load-placeholder" role="status">
                  The local inference controls load when you reach them. Model files are not fetched until you press Generate.
                </div>
              )}
            </div>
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

        </div>

      </main>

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

      <footer lang="en" className="bg-morgan-blue text-morgan-ink">
        <div className="mx-auto max-w-[1440px] px-5 py-10 md:px-12 lg:px-[7.4%]">
          <div className="flex flex-col gap-8 border-b border-morgan-line pb-9 md:flex-row md:items-end md:justify-between">
            <div><Mark /><p className="mt-4 max-w-[390px] text-base leading-6 text-morgan-ink">Open work, explicit limits, and a clearer path from mathematics to model.</p></div>
            <nav className="flex flex-wrap gap-x-6 gap-y-3 text-base text-morgan-ink" aria-label="Footer navigation">
              <a className="footer-link" href={import.meta.env.BASE_URL} aria-current="page">Home</a>
              <a className="footer-link" href={evidencePageUrl}>Research &amp; testing</a>
              <a className="footer-link" href={labsPageUrl}>Device lab</a>
              <a className="footer-link" href={mathReferenceUrl}>Math guide</a>
              <a className="footer-link" href={`${import.meta.env.BASE_URL}legal/`}>Legal</a>
            </nav>
          </div>
          <details className="border-b border-morgan-line py-3">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-morgan-ink underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-morgan-yellow">
              Project documents and sources
            </summary>
            <nav className="mt-3 flex flex-wrap gap-x-6 gap-y-3 text-base text-morgan-ink" aria-label="Project source links">
              <a className="footer-link" href={`${repo}/blob/main/README.md`} target="_blank" rel="noreferrer">README</a>
              <a className="footer-link" href={`${repo}/blob/main/docs/archon-positioning-2026-12-05.md`} target="_blank" rel="noreferrer">System positioning</a>
              <a className="footer-link" href={`${repo}/blob/main/docs/works-cited.md`} target="_blank" rel="noreferrer">Works Cited</a>
              <a className="footer-link" href={`${repo}/blob/main/docs/anchor-mathematics.md`} target="_blank" rel="noreferrer">Anchor formula notes</a>
              <a className="footer-link" href={repo} target="_blank" rel="noreferrer">GitHub <ArrowUpRight className="ml-1 inline" size={16} /></a>
            </nav>
          </details>
          <div className="flex flex-col gap-2 pt-5 text-sm text-morgan-muted sm:flex-row sm:items-center sm:justify-between"><span>Archon is agentic software in development; its language model is one component.</span><a className="footer-link" href={`${import.meta.env.BASE_URL}legal/`}>Read privacy, storage, and research limits</a></div>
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
