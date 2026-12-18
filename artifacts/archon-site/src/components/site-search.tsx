import { useAccessibilityPreferences } from "./accessibility-settings";
import { siteRouteCopy } from "./site-route-copy";

export function SiteSearch() {
  const { language } = useAccessibilityPreferences();
  const text = siteRouteCopy[language];
  return (
    <details className="site-search" data-site-search lang={language}>
      <summary aria-label={text.searchLabel}>{text.search}</summary>
      <div className="site-search-content">
        <form className="site-search-form" data-site-search-form role="search" hidden>
          <label htmlFor="site-search-query">{text.searchLabel}</label>
          <div className="site-search-controls">
            <input
              id="site-search-query"
              type="search"
              name="q"
              minLength={2}
              maxLength={100}
              autoComplete="off"
              placeholder="Example: 395/528"
            />
            <button type="submit">{text.searchButton}</button>
          </div>
          <p className="site-search-hint">
            {text.searchHint}
          </p>
          <p className="site-search-status" data-search-status role="status" aria-live="polite" />
          <ol className="site-search-results" data-search-results />
        </form>
        <noscript>
            <p className="site-search-hint">{text.noScriptSearch}</p>
        </noscript>
      </div>
    </details>
  );
}
