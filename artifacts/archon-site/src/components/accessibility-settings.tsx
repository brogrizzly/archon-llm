import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type SiteLanguage = "en-US" | "en-GB" | "es" | "fr" | "ja" | "ko" | "uk";
export type MathDisplay = "equation" | "words";

type Preferences = {
  language: SiteLanguage;
  mathDisplay: MathDisplay;
  largeText: boolean;
  highContrast: boolean;
  setLanguage: (value: SiteLanguage) => void;
  setMathDisplay: (value: MathDisplay) => void;
  setLargeText: (value: boolean) => void;
  setHighContrast: (value: boolean) => void;
};

const STORAGE_KEY = "archon-accessibility-preferences-v1";
const PreferencesContext = createContext<Preferences | null>(null);

type LanguageLabels = {
  open: string;
  short: string;
  title: string;
  language: string;
  math: string;
  equation: string;
  words: string;
  textSize: string;
  standard: string;
  large: string;
  contrast: string;
  screenReader: string;
  deaf: string;
  scope: string;
};

const labels: Record<SiteLanguage, LanguageLabels> = {
  "en-US": {
    open: "text, contrast, and math",
    short: "Access",
    title: "Display and language",
    language: "Language",
    math: "Math display",
    equation: "Equation and description",
    words: "Words only",
    textSize: "Text size",
    standard: "Standard",
    large: "Larger text",
    contrast: "Higher contrast",
    screenReader:
      "Screen readers: controls have labels and equations include a spoken description.",
    deaf:
      "Deaf or hard-of-hearing visitors: this site uses text; no sound is needed.",
    scope:
      "The home guide, glossary, G4LO exercise, navigation, and selected page summaries switch languages. Detailed Evidence, Labs, and Math content is still being translated.",
  },
  "en-GB": {
    open: "text, contrast, and math",
    short: "Access",
    title: "Display and language",
    language: "Language",
    math: "Math display",
    equation: "Equation and description",
    words: "Words only",
    textSize: "Text size",
    standard: "Standard",
    large: "Larger text",
    contrast: "Higher contrast",
    screenReader:
      "Screen readers: controls have labels and equations include a spoken description.",
    deaf:
      "Deaf or hard-of-hearing visitors: this site uses text; no sound is needed.",
    scope:
      "The home guide, glossary, G4LO exercise, navigation, and selected page summaries switch languages. Detailed Evidence, Labs, and Math content is still being translated.",
  },
  es: {
    open: "Ajustes de accesibilidad",
    short: "Acceso",
    title: "Visualización e idioma",
    language: "Idioma",
    math: "Formato matemático",
    equation: "Ecuación y descripción",
    words: "Solo palabras",
    textSize: "Tamaño del texto",
    standard: "Estándar",
    large: "Texto más grande",
    contrast: "Más contraste",
    screenReader:
      "Lectores de pantalla: los controles tienen etiquetas y las ecuaciones incluyen una descripción hablada.",
    deaf:
      "Personas sordas o con dificultades auditivas: este sitio usa texto; no necesita sonido.",
    scope:
      "La guía de inicio, el glosario, el ejercicio G4LO, la navegación y algunos resúmenes cambian de idioma. El contenido detallado de Evidencia, el laboratorio y Matemáticas sigue en traducción.",
  },
  fr: {
    open: "Paramètres d’accessibilité",
    short: "Accès",
    title: "Affichage et langue",
    language: "Langue",
    math: "Affichage des maths",
    equation: "Équation et description",
    words: "Mots uniquement",
    textSize: "Taille du texte",
    standard: "Standard",
    large: "Texte plus grand",
    contrast: "Contraste renforcé",
    screenReader:
      "Lecteurs d’écran : les commandes sont étiquetées et les équations ont une description vocale.",
    deaf:
      "Personnes sourdes ou malentendantes : le site utilise du texte ; aucun son n’est nécessaire.",
    scope:
      "Le guide d’accueil, le glossaire, l’exercice G4LO, la navigation et certains résumés changent de langue. Les détails de Recherche, du laboratoire et des Maths sont encore en cours de traduction.",
  },
  ja: {
    open: "アクセシビリティ設定",
    short: "設定",
    title: "表示と言語",
    language: "言語",
    math: "数式の表示",
    equation: "数式と説明",
    words: "文章のみ",
    textSize: "文字サイズ",
    standard: "標準",
    large: "大きい文字",
    contrast: "高コントラスト",
    screenReader:
      "スクリーンリーダー向け：操作にはラベルがあり、数式には読み上げ用の説明があります。",
    deaf:
      "聴覚に障害のある方へ：このサイトはテキストを使用し、音声は必要ありません。",
    scope:
      "ホームのガイド、用語集、G4LO 演習、ナビゲーション、一部の概要は選択した言語に切り替わります。エビデンス、実験室、数学の詳細は翻訳作業中です。",
  },
  ko: {
    open: "접근성 설정",
    short: "설정",
    title: "화면 및 언어",
    language: "언어",
    math: "수식 표시",
    equation: "수식과 설명",
    words: "문장만 표시",
    textSize: "글자 크기",
    standard: "기본",
    large: "큰 글자",
    contrast: "고대비",
    screenReader:
      "스크린 리더 안내: 각 조작 항목에 레이블이 있으며 수식에는 음성 설명이 있습니다.",
    deaf:
      "청각 장애가 있는 방문자: 이 사이트는 텍스트를 사용하며 소리가 필요하지 않습니다.",
    scope:
      "홈 안내, 용어집, G4LO 연습, 탐색 메뉴, 일부 요약은 선택한 언어로 바뀝니다. 증거, 실험실, 수학의 상세 내용은 번역 중입니다.",
  },
  uk: {
    open: "Налаштування доступності",
    short: "Доступ",
    title: "Відображення та мова",
    language: "Мова",
    math: "Відображення математики",
    equation: "Рівняння й опис",
    words: "Лише слова",
    textSize: "Розмір тексту",
    standard: "Стандартний",
    large: "Збільшений текст",
    contrast: "Вищий контраст",
    screenReader:
      "Для програм читання з екрана: елементи мають підписи, а рівняння — голосовий опис.",
    deaf:
      "Для глухих і слабкочуючих відвідувачів: сайт використовує текст, звук не потрібен.",
    scope:
      "Домашній посібник, глосарій, вправа G4LO, навігація та окремі підсумки доступні вибраною мовою. Детальний зміст доказів, лабораторії та математики ще перекладається.",
  },
} as const;

function readSavedPreferences(): {
  language: SiteLanguage;
  mathDisplay: MathDisplay;
  largeText: boolean;
  highContrast: boolean;
} {
  const defaults = {
    language: "en-US" as SiteLanguage,
    mathDisplay: "words" as MathDisplay,
    largeText: false,
    highContrast: false,
  };
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return defaults;
    const value: unknown = JSON.parse(stored);
    if (!value || typeof value !== "object") return defaults;
    const saved = value as Partial<typeof defaults>;
    return {
      language:
        saved.language === "en-US" ||
        saved.language === "en-GB" ||
        saved.language === "es" ||
        saved.language === "fr" ||
        saved.language === "ja" ||
        saved.language === "ko" ||
        saved.language === "uk"
          ? saved.language
          : "en-US",
      mathDisplay: saved.mathDisplay === "equation" ? "equation" : "words",
      largeText: saved.largeText === true,
      highContrast: saved.highContrast === true,
    };
  } catch {
    return defaults;
  }
}

export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [saved] = useState(readSavedPreferences);
  const [language, setLanguage] = useState<SiteLanguage>(saved.language);
  const [mathDisplay, setMathDisplay] = useState<MathDisplay>(saved.mathDisplay);
  const [largeText, setLargeText] = useState(saved.largeText);
  const [highContrast, setHighContrast] = useState(saved.highContrast);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dataset.textSize = largeText ? "large" : "standard";
    root.dataset.highContrast = highContrast ? "high" : "standard";
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ language, mathDisplay, largeText, highContrast }),
      );
    } catch {
      // Preferences remain active for this tab if browser storage is unavailable.
    }
  }, [language, mathDisplay, largeText, highContrast]);

  return (
    <PreferencesContext.Provider
      value={{
        language,
        mathDisplay,
        largeText,
        highContrast,
        setLanguage,
        setMathDisplay,
        setLargeText,
        setHighContrast,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function useAccessibilityPreferences() {
  const value = useContext(PreferencesContext);
  if (!value) {
    throw new Error("AccessibilityProvider is required for site preferences.");
  }
  return value;
}

export function AccessibilitySettings() {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const {
    language,
    mathDisplay,
    largeText,
    highContrast,
    setLanguage,
    setMathDisplay,
    setLargeText,
    setHighContrast,
  } = useAccessibilityPreferences();
  const text = labels[language];
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !detailsRef.current?.contains(event.target)) {
        detailsRef.current?.removeAttribute("open");
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  useEffect(() => {
    const openFromHash = () => {
      if (window.location.hash === "#accessibility-settings") {
        detailsRef.current?.setAttribute("open", "");
        detailsRef.current?.querySelector("summary")?.focus();
      }
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  return (
    <details
      ref={detailsRef}
      id="accessibility-settings"
      className="accessibility-settings relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && detailsRef.current?.open) {
          event.preventDefault();
          detailsRef.current.open = false;
          detailsRef.current.querySelector("summary")?.focus();
        }
      }}
    >
      <summary
        className="accessibility-settings-trigger"
        aria-label={
          language === "en-US" || language === "en-GB"
            ? "Aa Access · text, contrast, and math"
            : `${text.short} — ${text.open}`
        }
        data-testid="button-accessibility-settings"
      >
        <span aria-hidden="true">Aa</span>
        <span>{text.short}</span>
      </summary>
      <div
        className="accessibility-settings-panel"
        aria-label={text.title}
      >
        <h2 className="font-semibold">{text.title}</h2>
        <label className="accessibility-field" htmlFor="site-language">
          <span>{text.language}</span>
          <select
            id="site-language"
            value={language}
            onChange={(event) => setLanguage(event.currentTarget.value as SiteLanguage)}
          >
            <option value="en-US" lang="en-US">English (US)</option>
            <option value="en-GB" lang="en-GB">English (UK · metric)</option>
            <option value="es" lang="es">Español</option>
            <option value="fr" lang="fr">Français</option>
            <option value="ja" lang="ja">日本語</option>
            <option value="ko" lang="ko">한국어</option>
            <option value="uk" lang="uk">Українська</option>
          </select>
        </label>
        <label className="accessibility-field" htmlFor="site-math-display">
          <span>{text.math}</span>
          <select
            id="site-math-display"
            value={mathDisplay}
            onChange={(event) => setMathDisplay(event.currentTarget.value as MathDisplay)}
          >
            <option value="equation">{text.equation}</option>
            <option value="words">{text.words}</option>
          </select>
        </label>
        <label className="accessibility-field" htmlFor="site-text-size">
          <span>{text.textSize}</span>
          <select
            id="site-text-size"
            value={largeText ? "large" : "standard"}
            onChange={(event) => setLargeText(event.currentTarget.value === "large")}
          >
            <option value="standard">{text.standard}</option>
            <option value="large">{text.large}</option>
          </select>
        </label>
        <label className="accessibility-checkbox" htmlFor="site-high-contrast">
          <input
            id="site-high-contrast"
            type="checkbox"
            checked={highContrast}
            onChange={(event) => setHighContrast(event.currentTarget.checked)}
          />
          <span>{text.contrast}</span>
        </label>
        <div className="accessibility-help">
          <p>{text.screenReader}</p>
          <p>{text.deaf}</p>
          <p>{text.scope}</p>
        </div>
      </div>
    </details>
  );
}
