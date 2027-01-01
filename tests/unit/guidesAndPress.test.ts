import { describe, expect, it } from 'vitest';
import { filterRulesGuides, normalizeSearchText } from '@modules/guides/guidesSearch';
import {
  buildNewspaperAIPrompt,
  EDITORIAL_TONES,
  getEditorPageNumbers,
  getOccupiedPageNumbers,
} from '@modules/newspaper/newspaperLogic';

describe('Rules Guides Search (Ayudas)', () => {
  it('normalizes accents and matches key Spanish RPG mechanics', () => {
    expect(normalizeSearchText('Ataqué de Oportunidad')).toBe('ataque de oportunidad');

    const stealth = filterRulesGuides({
      query: 'sigilo',
      system: 'all',
      category: 'all',
      locale: 'es',
    });
    expect(stealth.some((item) => item.id === 'stealth')).toBe(true);

    const aoo = filterRulesGuides({
      query: 'ataque de oportunidad',
      system: 'dnd5e',
      category: 'combat',
      locale: 'es',
    });
    expect(aoo.some((item) => item.id === 'opportunity-attack')).toBe(true);

    const ready = filterRulesGuides({
      query: 'preparar',
      system: 'all',
      category: 'all',
      locale: 'es',
    });
    expect(ready.some((item) => item.id === 'ready-action')).toBe(true);

    const pf2eOnly = filterRulesGuides({
      query: '3 acciones',
      system: 'pf2e',
      category: 'all',
      locale: 'es',
    });
    expect(pf2eOnly.some((item) => item.id === 'pf2e-three-actions')).toBe(true);
  });
});

describe('Newspaper Empty-Page Export Guard & Standardized AI Tones', () => {
  it('never includes trailing empty pages in occupied printable pages', () => {
    const itemsByPage = {
      '1': [
        {
          id: 'n1',
          type: 'news' as const,
          title: 'Titular',
          body: 'Cuerpo',
          size: 'span-6' as const,
          image: '',
          specialStyle: null,
          extra: null,
          sealIcon: null,
          sealImage: null,
        },
      ],
      '2': [],
    };

    expect(getOccupiedPageNumbers(itemsByPage)).toEqual([1]);
    expect(getEditorPageNumbers(itemsByPage)).toEqual([1, 2]);
  });

  it('builds structured AI prompt with standardized editorial tone criteria', () => {
    expect(EDITORIAL_TONES.length).toBeGreaterThanOrEqual(7);
    const { systemPrompt, userPrompt } = buildNewspaperAIPrompt({
      kind: 'news',
      censorship: 'medium',
      toneId: 'satirical',
      toneNote: 'Mencionar al alcalde',
      maxChars: 350,
      topic: 'Subida de impuestos al pan',
      town: 'Vado Verde',
      character: 'Alcalde Corvus',
    });

    expect(systemPrompt).toContain('TONO SATÍRICO Y MORDAZ');
    expect(systemPrompt).toContain('CENSURA MEDIA');
    expect(userPrompt).toContain('Matiz adicional: Mencionar al alcalde.');
  });
});
