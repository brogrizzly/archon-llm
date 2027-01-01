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
      "The interactive overview, December 29 and 30 summaries, navigation, settings, and Learn guide are translated. The December 31 validation and January 1 governance records and transcripts remain English-only, as do detailed research records, Lab controls, Math explanations, Support, and Legal. The static reader is English-only and cannot apply language preferences. Research values are never converted.",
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
      "The interactive overview, 29 and 30 December summaries, navigation, settings, and Learn guide are translated. The 31 December validation and 1 January governance records and transcripts remain in English, as do detailed research records, Lab controls, Math explanations, Support, and Legal; the static reader is English-only and cannot apply language preferences. Research values are never converted.",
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
      "La versión interactiva traduce el resumen general, los resúmenes del 29 y 30 de diciembre, la navegación, los ajustes y la guía Aprender. Los registros y transcritos de validación del 31 de diciembre y gobernanza del 1 de enero siguen en inglés, al igual que los registros detallados, los controles del laboratorio, las explicaciones matemáticas y los textos de Apoyo y Legal. La versión estática solo está en inglés y no aplica las preferencias de idioma. Los valores de investigación no se convierten.",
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
      "La version interactive traduit la présentation, les résumés des 29 et 30 décembre, la navigation, les réglages et le guide Apprendre. Les dossiers et transcriptions de validation du 31 décembre et de gouvernance du 1er janvier restent en anglais, tout comme les dossiers détaillés, les commandes du laboratoire, les explications mathématiques et les textes Soutien et Mentions légales. La version statique est uniquement en anglais et n’applique pas les préférences de langue. Les valeurs de recherche ne sont pas converties.",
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
      "対話版では、概要、12月29日と30日の要約、ナビゲーション、設定、Learn ガイドを翻訳しています。12月31日の検証と1月1日のガバナンスの記録・テキスト説明は英語のみです。詳細な研究記録、実験室の操作項目、数学の説明、Support、Legal も英語のみです。静的ページは英語のみで、言語設定は適用されません。研究値は換算しません。",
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
      "대화형 페이지에서는 개요, 12월 29일과 30일 요약, 탐색 메뉴, 설정, Learn 안내를 번역합니다. 12월 31일 검증 및 1월 1일 거버넌스 기록과 텍스트 설명은 영어만 제공합니다. 자세한 연구 기록, 실험실 조작 항목, 수학 설명, Support, Legal도 영어만 제공합니다. 정적 페이지는 영어만 제공하며 언어 설정은 적용되지 않습니다. 연구 값은 환산하지 않습니다.",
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
      "Інтерактивна версія перекладає огляд, підсумки за 29 і 30 грудня, навігацію, налаштування та посібник Learn. Записи й текстові описи перевірки за 31 грудня та урядування за 1 січня залишаються англійською, як і докладні дослідницькі записи, елементи керування лабораторією, математичні пояснення, Support і Legal. Статична версія лише англійською й не застосовує мовні налаштування. Дослідницькі значення не перераховуються.",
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
      lang={language}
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
