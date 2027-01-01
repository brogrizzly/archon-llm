// The static reader and React share the same structure and unmodified measurements.
import { createElement as h } from 'react';
import record from '../content/december-30-r3.json' with { type: 'json' };
import type { SiteLanguage } from './accessibility-settings';
import { siteRouteCopy } from './site-route-copy.ts';

type Props = {
  page: 'home' | 'research' | 'evidence' | 'math';
  language: SiteLanguage;
  base: string;
};

function measurements() {
  return h('div', { className: 'december-evidence-table-region', tabIndex: 0, role: 'region', 'aria-label': 'R3 scores and losses', style: { overflowX: 'auto' } },
    h('table', { className: 'december-evidence-table', style: { minWidth: '34rem', tableLayout: 'auto', width: '100%', fontVariantNumeric: 'tabular-nums' } },
      h('caption', null, record.caption),
      h('thead', null, h('tr', null, ...record.columns.map(label => h('th', { key: label, scope: 'col', style: { whiteSpace: 'nowrap' } }, label)))),
      h('tbody', null, ...record.rows.map(([step, ...cells]) => h('tr', { key: step },
        h('th', { scope: 'row' }, step), ...cells.map((value, index) => h('td', { key: index, style: { whiteSpace: 'nowrap' } }, value)))))));
}

export function R3Record({ page, language, base }: Props) {
  const copy = record.locales[page === 'math' ? 'en-US' : language];
  const home = page === 'home';
  const evidence = page === 'evidence';
  const math = page === 'math';
  const id = `december-30-${page}`;
  const title = home ? 'home-latest-research-title' : `${id}-title`;
  const link = (href: string, label: string) => h('a', {
    href,
    style: { display: 'inline-flex', minHeight: '2.75rem', alignItems: 'center', color: 'var(--reader-link)', textDecoration: 'underline', textUnderlineOffset: '0.2em' },
  }, label);
  const nav = { display: 'flex', flexWrap: 'wrap', gap: '0.25rem 1rem' } as const;
  const details = math ? record.formula : record.evidence;
  const panel = h('div', {
    className: home || math ? undefined : 'panel r3-record-panel',
    style: home || math ? undefined : { border: '1px solid var(--reader-line)', backgroundColor: 'var(--reader-panel)', color: 'var(--reader-ink)', padding: '1rem' },
  },
    h('p', { className: 'home-kicker font-code text-xs', style: { color: 'var(--reader-focus)' } }, `${copy.date} · AMC-001 R3`),
    h('h2', { id: title, style: { marginTop: '0.25rem', color: 'var(--reader-link)' } }, math ? 'What did the R3 loss measure?' : copy.title),
    h('p', { style: { marginTop: '0.5rem', maxWidth: '56rem', lineHeight: 1.7 }, 'data-testid': 'r3-summary' }, copy.summary),
    home && h('p', { id: 'research-questions-link', style: { marginTop: '0.5rem' } },
      link(`${base}evidence/#research-questions`, siteRouteCopy[language].researchQuestionsLink)),
    (home || evidence || page === 'research') && h('figure', { className: 'mt-4 max-w-4xl' },
      h('img', {
        src: `${base}assets/archon-december-30-r3-seed55.png`,
        alt: copy.imageAlt,
        width: 1536,
        height: 1024,
        loading: 'lazy',
        decoding: 'async',
        style: { display: 'block', width: '100%', height: 'auto', maxWidth: '100%' },
      })),
    h('nav', { style: nav, 'aria-label': `AMC-001 R3 · ${copy.date}` },
      !evidence && link(`${base}evidence/#december-30-evidence`, copy.evidence),
      !math && link(`${base}math/#december-30-math`, copy.math)),
    (evidence || math) && h('div', { lang: 'en', style: { display: 'grid', gap: '0.75rem', color: 'var(--reader-muted)', fontSize: '0.875rem', lineHeight: 1.6 } },
      h('p', null, details[0]), evidence && measurements(),
      ...details.slice(1).map(text => h('p', null, text)),
      h('nav', { style: nav, 'aria-label': 'R3 sources · 377143b' },
        ...Object.entries(record.sources).map(([label, href]) => link(href, label)))));
  return h('section', { id, lang: math ? 'en' : language, 'aria-labelledby': title,
    className: home ? 'portal-home-status' : math ? 'math-card' : 'mx-auto max-w-[1120px] scroll-mt-24 px-5 pb-5 md:px-12',
  }, panel);
}
