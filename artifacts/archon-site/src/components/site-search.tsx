export function SiteSearch() {
  return (
    <details className="site-search" data-site-search lang="en">
      <summary aria-label="Search public site text">Search</summary>
      <div className="site-search-content">
        <form className="site-search-form" data-site-search-form role="search" hidden>
          <label htmlFor="site-search-query">Search Home, Evidence, Labs, and Math</label>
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
            <button type="submit">Search</button>
          </div>
          <p className="site-search-hint">
            Searches public page text in this browser only. No search terms are sent to a server.
          </p>
          <p className="site-search-status" data-search-status role="status" aria-live="polite" />
          <ol className="site-search-results" data-search-results />
        </form>
        <noscript>
          <p className="site-search-hint">
            Search needs JavaScript. All page text remains available with your browser’s Find command.
          </p>
        </noscript>
      </div>
    </details>
  );
}
