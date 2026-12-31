import { createElement as h } from "react";
import type { SiteLanguage } from "./accessibility-settings";
import type { SiteRouteCopy } from "./site-route-copy";

type Props = {
  copy: SiteRouteCopy;
  language: SiteLanguage;
  mathHref: string;
  bibliographyHref: string;
};

export function ResearchQuestionsSection({ copy, language, mathHref, bibliographyHref }: Props) {
  const panelStyle = {
    border: "1px solid var(--reader-line)",
    backgroundColor: "var(--reader-panel)",
    color: "var(--reader-ink)",
    padding: "1rem",
  } as const;
  const bodyStyle = {
    marginTop: "0.75rem",
    maxWidth: "64rem",
    color: "var(--reader-muted)",
    lineHeight: 1.7,
  } as const;

  return h("section", {
    id: "research-questions",
    lang: language,
    className: "panel research-questions-section",
    style: panelStyle,
    "aria-labelledby": "research-sufficiency-thesis-question",
    "data-testid": "research-sufficiency-thesis",
  },
  h("span", { id: "research-sufficiency-thesis", className: "route-anchor-alias", "aria-hidden": "true" }),
  h("p", {
    className: "kicker",
    style: { color: "var(--reader-link)" },
  }, copy.researchQuestionsEyebrow),
  h("h2", {
    id: "research-sufficiency-thesis-question",
    className: "research-central-question",
    style: {
      maxWidth: "34ch",
      marginTop: "0.25rem",
      color: "var(--reader-link)",
      fontSize: "clamp(1.35rem, 5vw, 2rem)",
      lineHeight: 1.2,
    },
    "data-testid": "research-thesis-question",
  }, copy.researchThesisQuestion),
  h("p", { style: bodyStyle, "data-testid": "research-thesis-body" }, copy.researchThesisBody),
  h("p", { style: bodyStyle, "data-testid": "research-thesis-status" }, copy.researchThesisStatus),
  h("p", { style: { ...bodyStyle, fontSize: "0.95rem" }, "data-testid": "research-thesis-uses" }, copy.researchThesisUses),
  h("p", { style: { ...bodyStyle, fontSize: "0.95rem" } },
    copy.researchThesisEfficiencyNote,
    " ",
    h("a", {
      href: mathHref,
      style: {
        color: "var(--reader-link)",
        fontWeight: 700,
        textDecoration: "underline",
        textUnderlineOffset: "0.2em",
      },
      "data-testid": "research-thesis-efficiency-link",
    }, copy.researchThesisEfficiencyLink)),
  h("div", { className: "research-question-list", style: { marginTop: "1.25rem" } },
    h("h3", { style: { color: "var(--reader-link)", marginBottom: "0.25rem" } }, copy.researchQuestionsHeading),
    h("p", { style: { ...bodyStyle, marginTop: "0.25rem" }, "data-testid": "research-questions-open-note" }, copy.researchQuestionsOpenNote),
    h("ol", {
      style: {
        display: "grid",
        gap: "0.75rem",
        marginTop: "0.75rem",
        paddingInlineStart: "1.5rem",
      },
    }, ...copy.researchQuestions.map(({ label, question }) => h("li", {
      key: label,
      style: { maxWidth: "68ch", paddingInlineStart: "0.2rem" },
    },
    h("strong", null, label),
    h("span", null, ` — ${question}`)))),
    h("p", {
      style: { ...bodyStyle, fontSize: "0.95rem" },
      "data-testid": "research-questions-baseline-note",
  }, copy.researchQuestionsBaselineNote),
  h("p", { style: { ...bodyStyle, marginTop: "0.5rem", fontSize: "0.95rem" } },
    h("a", {
      href: bibliographyHref,
      style: {
        color: "var(--reader-link)",
        fontWeight: 700,
        textDecoration: "underline",
        textUnderlineOffset: "0.2em",
      },
      "data-testid": "research-bibliography-link",
    }, copy.bibliographyTitle))));
}
