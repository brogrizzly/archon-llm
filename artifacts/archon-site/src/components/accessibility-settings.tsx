import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type SiteLanguage = "en-US" | "en-GB" | "es" | "fr" | "ja" | "ko" | "uk";
export type MathDisplay = "equation" | "words";
export type ThemePreference = "system" | "day" | "low-glare" | "red-relief";
export type ResolvedTheme = "day" | "low-glare" | "red-relief";

type Preferences = {
  language: SiteLanguage;
  mathDisplay: MathDisplay;
  largeText: boolean;
  highContrast: boolean;
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setLanguage: (value: SiteLanguage) => void;
  setMathDisplay: (value: MathDisplay) => void;
  setLargeText: (value: boolean) => void;
  setHighContrast: (value: boolean) => void;
  setTheme: (value: Exclude<ThemePreference, "system">) => void;
};

const STORAGE_KEY = "archon-accessibility-preferences-v1";
const PreferencesContext = createContext<Preferences | null>(null);

type LanguageLabels = {
  open: string;
  short: string;
  title: string;
  theme: string;
  day: string;
  lowGlare: string;
  redRelief: string;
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
    theme: "Color theme",
    day: "Light / Day",
    lowGlare: "Dark / Low-glare",
    redRelief: "Red relief",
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
    theme: "Color theme",
    day: "Light / Day",
    lowGlare: "Dark / Low-glare",
    redRelief: "Red relief",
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
    theme: "Tema de color",
    day: "Claro / día",
    lowGlare: "Oscuro / menos brillo",
    redRelief: "Modo rojo de alivio",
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
    theme: "Thème de couleur",
    day: "Clair / jour",
    lowGlare: "Sombre / faible luminosité",
    redRelief: "Mode rouge apaisant",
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
    theme: "配色",
    day: "ライト / 昼",
    lowGlare: "ダーク / 低グレア",
    redRelief: "赤色軽減",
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
    theme: "색상 테마",
    day: "밝게 / 주간",
    lowGlare: "어둡게 / 눈부심 완화",
    redRelief: "적색 완화",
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
    theme: "Колірна тема",
    day: "Світла / день",
    lowGlare: "Темна / менше відблисків",
    redRelief: "Червоний режим",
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
  theme: ThemePreference;
} {
  const defaults = {
    language: "en-US" as SiteLanguage,
    mathDisplay: "words" as MathDisplay,
    largeText: false,
    highContrast: false,
    theme: "system" as ThemePreference,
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
      theme:
        saved.theme === "day" || saved.theme === "low-glare" || saved.theme === "red-relief"
          ? saved.theme
          : "system",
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
  const [theme, setTheme] = useState<ThemePreference>(saved.theme);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    saved.theme === "day" || saved.theme === "low-glare" || saved.theme === "red-relief"
      ? saved.theme
      : window.matchMedia?.("(prefers-color-scheme: light)").matches
        ? "day"
        : "low-glare",
  );

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia?.("(prefers-color-scheme: light)");
    const applyTheme = () => {
      const nextTheme: ResolvedTheme = theme === "system"
        ? media?.matches
          ? "day"
          : "low-glare"
        : theme;
      root.dataset.theme = nextTheme;
      root.dataset.themePreference = theme;
      root.style.colorScheme = nextTheme === "day" ? "light" : "dark";
      const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      themeColor?.setAttribute(
        "content",
        nextTheme === "day" ? "#f2f0e8" : nextTheme === "red-relief" ? "#211719" : "#0b0e11",
      );
      setResolvedTheme(nextTheme);
    };
    root.lang = language;
    root.dataset.textSize = largeText ? "large" : "standard";
    root.dataset.highContrast = highContrast ? "high" : "standard";
    applyTheme();
    media?.addEventListener("change", applyTheme);
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ language, mathDisplay, largeText, highContrast, theme }),
      );
    } catch {
      // Preferences remain active for this tab if browser storage is unavailable.
    }
    return () => media?.removeEventListener("change", applyTheme);
  }, [language, mathDisplay, largeText, highContrast, theme]);

  return (
    <PreferencesContext.Provider
      value={{
        language,
        mathDisplay,
        largeText,
        highContrast,
        theme,
        resolvedTheme,
        setLanguage,
        setMathDisplay,
        setLargeText,
        setHighContrast,
        setTheme,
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

export function AccessibilitySettings({ portalRoot = null }: { portalRoot?: HTMLElement | null }) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const {
    language,
    mathDisplay,
    largeText,
    highContrast,
    theme,
    resolvedTheme,
    setLanguage,
    setMathDisplay,
    setLargeText,
    setHighContrast,
    setTheme,
  } = useAccessibilityPreferences();
  const text = labels[language];
  const closeSettings = () => {
    setSettingsOpen(false);
    detailsRef.current?.querySelector("summary")?.focus();
  };
  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (detailsRef.current?.contains(event.target) || panelRef.current?.contains(event.target)) return;
      setSettingsOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !settingsOpen) return;
      event.preventDefault();
      closeSettings();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [settingsOpen]);

  useEffect(() => {
    let focusFrame = 0;
    const openFromHash = () => {
      if (window.location.hash === "#accessibility-settings") {
        setSettingsOpen(true);
        window.cancelAnimationFrame(focusFrame);
        focusFrame = window.requestAnimationFrame(() => {
          detailsRef.current?.querySelector("summary")?.focus();
        });
      }
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener("hashchange", openFromHash);
    };
  }, []);

  const panel = (
    <div
      ref={panelRef}
      id="accessibility-settings-panel"
      className="accessibility-settings-panel"
      aria-labelledby="accessibility-settings-title"
      role="group"
      hidden={!settingsOpen}
    >
      <p id="accessibility-settings-title" className="font-semibold">{text.title}</p>
      <fieldset className="site-theme-toggle" aria-label={text.theme} data-testid="site-theme-toggle">
        <legend>{text.theme}</legend>
        <label className={resolvedTheme === "day" ? "is-selected" : ""}>
          <input
            type="radio"
            name="archon-color-theme"
            value="day"
            checked={resolvedTheme === "day"}
            onChange={() => setTheme("day")}
            onClick={() => setTheme("day")}
            aria-label={text.day}
            data-testid="theme-day"
          />
          <span>{text.day}</span>
        </label>
        <label className={resolvedTheme === "low-glare" ? "is-selected" : ""}>
          <input
            type="radio"
            name="archon-color-theme"
            value="low-glare"
            checked={resolvedTheme === "low-glare"}
            onChange={() => setTheme("low-glare")}
            onClick={() => setTheme("low-glare")}
            aria-label={text.lowGlare}
            data-testid="theme-low-glare"
          />
          <span>{text.lowGlare}</span>
        </label>
        <label className={resolvedTheme === "red-relief" ? "is-selected" : ""}>
          <input
            type="radio"
            name="archon-color-theme"
            value="red-relief"
            checked={resolvedTheme === "red-relief"}
            onChange={() => setTheme("red-relief")}
            onClick={() => setTheme("red-relief")}
            aria-label={text.redRelief}
            data-testid="theme-red-relief"
          />
          <span>{text.redRelief}</span>
        </label>
      </fieldset>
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
  );

  return (
    <div className="accessibility-settings-group">
      <details
        ref={detailsRef}
        id="accessibility-settings"
        className="accessibility-settings"
        open={settingsOpen}
        onToggle={(event) => setSettingsOpen(event.currentTarget.open)}
      >
        <summary
          className="accessibility-settings-trigger"
          aria-label={
            language === "en-US" || language === "en-GB"
              ? "Aa Access · text, contrast, and math"
              : `${text.short} — ${text.open}`
          }
          aria-controls="accessibility-settings-panel"
          aria-expanded={settingsOpen}
          data-testid="button-accessibility-settings"
        >
          <span aria-hidden="true">Aa</span>
          <span>{text.short}</span>
        </summary>
      </details>
      {portalRoot ? createPortal(panel, portalRoot) : panel}
    </div>
  );
}
