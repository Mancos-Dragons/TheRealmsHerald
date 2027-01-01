import type { SupportedLocale } from '@core/i18n/translations';
import {
  RULES_GUIDES,
  type RuleCategoryId,
  type RuleGuideEntry,
  type RuleSystemId,
} from './data/rulesGuides';

export interface GuidesFilterCriteria {
  readonly query: string;
  readonly system: RuleSystemId | 'all';
  readonly category: RuleCategoryId | 'all';
  readonly locale: SupportedLocale;
}

export function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function matchesQuery(entry: RuleGuideEntry, normalizedQuery: string, locale: SupportedLocale): boolean {
  if (!normalizedQuery) {
    return true;
  }
  const haystack = normalizeSearchText(
    [
      entry.title[locale],
      entry.title.es,
      entry.title.en,
      entry.summary[locale],
      ...entry.keywords,
      ...entry.steps[locale],
    ].join(' '),
  );
  return normalizedQuery.split(/\s+/).every((token) => haystack.includes(token));
}

export function filterRulesGuides(
  criteria: GuidesFilterCriteria,
  catalog: readonly RuleGuideEntry[] = RULES_GUIDES,
): RuleGuideEntry[] {
  const normalizedQuery = normalizeSearchText(criteria.query);
  return catalog.filter((entry) => {
    const matchesSystem = criteria.system === 'all' || entry.systems.includes(criteria.system);
    const matchesCat = criteria.category === 'all' || entry.category === criteria.category;
    return matchesSystem && matchesCat && matchesQuery(entry, normalizedQuery, criteria.locale);
  });
}
