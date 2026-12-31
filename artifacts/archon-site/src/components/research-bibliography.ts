import { createElement as h } from "react";
import bibliography from "../content/research-bibliography.json" with { type: "json" };
import type { SiteLanguage } from "./accessibility-settings";
import type { SiteRouteCopy } from "./site-route-copy";

type Citation = {
  authors: string;
  title: string;
  publication: string;
  date: string;
  href: string;
  note?: string;
};

type Props = {
  copy: SiteRouteCopy;
  language: SiteLanguage;
};

const panelClass =
  "panel mx-auto mb-6 max-w-[1120px] border border-morgan-line bg-morgan-panel px-4 py-5 text-morgan-ink sm:px-6 md:px-12";

function citationItem(citation: Citation, index: number) {
  return h("li", {
    key: `${citation.title}-${index}`,
    className: "max-w-4xl break-words py-2 leading-6",
    style: { overflowWrap: "anywhere" },
  },
  h("span", null, `${citation.authors}. `),
  h("cite", { className: "not-italic" },
    h("a", {
      className: "font-semibold text-morgan-cyan underline underline-offset-4",
      href: citation.href,
    }, citation.title)),
  h("span", null, `. ${citation.publication}, ${citation.date}.`),
  citation.note
    ? h("p", { className: "mt-1 text-sm text-morgan-muted" }, citation.note)
    : null);
}

export function ResearchBibliographySection({ copy, language }: Props) {
  return h("section", {
    id: "bibliography",
    lang: language,
    className: panelClass,
    "aria-labelledby": "research-bibliography-title",
    "data-testid": "research-bibliography",
  },
  h("p", { className: "font-code text-xs uppercase tracking-[.14em] text-morgan-yellow" }, copy.bibliographyEyebrow),
  h("h2", {
    id: "research-bibliography-title",
    className: "mt-2 text-xl font-bold text-morgan-cyan sm:text-2xl",
  }, copy.bibliographyTitle),
  h("p", { className: "mt-2 max-w-4xl leading-7 text-morgan-muted" }, copy.bibliographyIntro),
  h("p", { className: "mt-2 max-w-4xl text-sm leading-6 text-morgan-muted" }, copy.bibliographyLanguageNote),
  h("p", { className: "mt-2 max-w-4xl text-sm leading-6 text-morgan-muted", lang: "en" },
    "Source list pinned to 30 December 2026: GitHub commit ",
    h("a", {
      className: "font-semibold text-morgan-cyan underline underline-offset-4",
      href: `https://github.com/brogrizzly/archon-llm/blob/${bibliography.sourceRevision}/docs/works-cited.md`,
    }, h("code", null, bibliography.sourceRevision)),
    `, bibliography Git blob ${bibliography.sourceBlob}. This is a curated selection of public references, not an exhaustive literature review.`),

  h("details", { className: "mt-3 border border-morgan-line bg-morgan-page p-3", lang: "en" },
    h("summary", { className: "min-h-11 cursor-pointer py-2 font-semibold text-morgan-cyan" }, bibliography.nameClarification.title),
    h("p", { className: "max-w-4xl py-2 leading-7 text-morgan-muted" }, bibliography.nameClarification.body),
    h("p", { className: "max-w-4xl pb-2 text-sm leading-6 text-morgan-muted" },
      h("a", {
        className: "font-semibold text-morgan-cyan underline underline-offset-4",
        href: bibliography.nameClarification.implementationHref,
      }, "Saad-Falcon et al.’s public implementation"),
      " is linked only as a reference to that independent related work.")),

  h("div", { className: "mt-3 grid gap-2" },
    ...bibliography.groups.map((group) => h("details", {
      key: group.id,
      className: "border border-morgan-line bg-morgan-page px-3",
    },
    h("summary", { className: "min-h-11 cursor-pointer py-2 font-semibold text-morgan-cyan", lang: "en" }, group.title),
    h("p", { className: "max-w-4xl pb-2 text-sm leading-6 text-morgan-muted", lang: "en" }, group.note),
    h("ul", { className: "divide-y divide-morgan-line border-t border-morgan-line", lang: "en" },
      ...group.sources.map(citationItem))))),

  h("details", { className: "mt-3 border border-morgan-line bg-morgan-page px-3", lang: "en" },
    h("summary", { className: "min-h-11 cursor-pointer py-2 font-semibold text-morgan-cyan" },
      "Today’s project records · pinned provenance, not external literature"),
    h("p", { className: "max-w-4xl pb-2 text-sm leading-6 text-morgan-muted" },
      "These dated records document Archon’s own status. They do not turn the external literature into evidence for Archon."),
    h("ul", { className: "divide-y divide-morgan-line border-t border-morgan-line" },
      ...bibliography.projectRecords.map(citationItem))));
}
