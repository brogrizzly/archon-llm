(() => {
  const scriptElement = document.currentScript;
  const indexReference = scriptElement?.dataset.searchIndex;
  const scriptUrl = scriptElement?.src;
  const indexUrl = indexReference
    ? new URL(indexReference, document.baseURI)
    : scriptUrl
      ? new URL("site-search-index.json", scriptUrl)
      : null;
  if (!indexUrl) return;
  let indexPromise;

  async function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetch(indexUrl, { cache: "force-cache" }).then((response) => {
        if (!response.ok) throw new Error(`Search index returned HTTP ${response.status}.`);
        return response.json();
      }).then((index) => {
        if (index?.schema !== "archon-public-search.v1" || !Array.isArray(index.entries)) {
          throw new Error("The search index has an unsupported format.");
        }
        return index.entries;
      });
    }
    return indexPromise;
  }

  function renderResults(container, entries, query) {
    const status = container.querySelector("[data-search-status]");
    const list = container.querySelector("[data-search-results]");
    if (!(status instanceof HTMLElement) || !(list instanceof HTMLOListElement)) return;
    list.replaceChildren();

    const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    const matches = entries
      .map((entry, position) => {
        const text = String(entry.text ?? "");
        const folded = text.toLocaleLowerCase();
        const matchedTerms = terms.filter((term) => folded.includes(term)).length;
        return { entry, position, matchedTerms };
      })
      .filter((item) => item.matchedTerms === terms.length)
      .sort((left, right) => right.matchedTerms - left.matchedTerms || left.position - right.position)
      .slice(0, 8);

    if (matches.length === 0) {
      status.textContent = "No matching public page text was found.";
      return;
    }

    for (const { entry } of matches) {
      const url = new URL(String(entry.href ?? ""), window.location.href);
      if (url.origin !== window.location.origin) continue;
      const item = document.createElement("li");
      const link = document.createElement("a");
      const title = document.createElement("strong");
      const snippet = document.createElement("span");
      title.textContent = String(entry.title || entry.routeLabel || "Archon page");
      snippet.textContent = String(entry.text || "").slice(0, 260);
      link.href = `${url.pathname}${url.search}${url.hash}`;
      link.append(title, snippet);
      item.append(link);
      list.append(item);
    }
    status.textContent = `${list.children.length} matching result${list.children.length === 1 ? "" : "s"}. Search stays in this browser.`;
  }

  function revealForms() {
    document.querySelectorAll("[data-site-search-form]").forEach((form) => {
      if (form instanceof HTMLFormElement) form.hidden = false;
    });
  }

  revealForms();
  new MutationObserver(revealForms).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  document.addEventListener("submit", async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches("[data-site-search-form]")) return;
    event.preventDefault();
    const container = form.closest("[data-site-search]");
    const input = form.querySelector('input[type="search"]');
    const status = container?.querySelector("[data-search-status]");
    if (!(container instanceof HTMLElement) || !(input instanceof HTMLInputElement) || !(status instanceof HTMLElement)) return;
    const query = input.value.trim();
    if (query.length < 2) {
      status.textContent = "Enter at least two characters.";
      return;
    }
    status.textContent = "Searching the public page text…";
    try {
      renderResults(container, await loadIndex(), query);
    } catch {
      status.textContent = "Search is unavailable. All page text remains available with browser Find.";
    }
  });
})();
