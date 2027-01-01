import { z } from 'zod';
import type {
  CensorshipLevel,
  NewspaperItem,
  NewspaperState,
} from '@core/campaign/schemas';

export type AIArticleKind = 'news' | 'ad' | 'wanted' | 'decree' | 'obituary';

export const AIArticleResponseSchema = z.object({
  title: z.string().min(1).max(240),
  body: z.string().min(1).max(8000),
  extra: z.string().max(240).optional(),
});

export type AIArticleResponse = z.infer<typeof AIArticleResponseSchema>;

export function getLastActivePage(itemsByPage: Record<string, NewspaperItem[]>): number {
  const activePages = Object.entries(itemsByPage)
    .filter(([, items]) => items.length > 0)
    .map(([key]) => Number.parseInt(key, 10))
    .filter((num) => Number.isFinite(num) && num >= 1);

  return activePages.length === 0 ? 1 : Math.max(...activePages);
}

export function addItemToNewspaper(
  state: NewspaperState,
  targetPage: number,
  item: NewspaperItem,
): NewspaperState {
  if (item.type === 'special') {
    return addSpecialCoverItem(state, item);
  }
  const key = String(Math.max(1, targetPage));
  const current = state.itemsByPage[key] ?? [];
  return {
    ...state,
    itemsByPage: {
      ...state.itemsByPage,
      [key]: [...current, item],
    },
  };
}

function addSpecialCoverItem(state: NewspaperState, item: NewspaperItem): NewspaperState {
  const coverItem: NewspaperItem = { ...item, type: 'special', size: 'span-12' };
  const page1 = state.itemsByPage['1'] ?? [];
  const isReplacingSpecial = page1.length > 0 && page1[0]?.type === 'special';

  if (isReplacingSpecial || page1.length === 0) {
    return {
      ...state,
      itemsByPage: {
        ...state.itemsByPage,
        '1': [coverItem],
      },
    };
  }

  const shifted: Record<string, NewspaperItem[]> = { '1': [coverItem] };
  for (const [pageKey, items] of Object.entries(state.itemsByPage)) {
    const pageNum = Number.parseInt(pageKey, 10);
    if (Number.isFinite(pageNum) && pageNum >= 1) {
      shifted[String(pageNum + 1)] = items;
    }
  }
  return { ...state, itemsByPage: shifted };
}

export function deleteItemFromNewspaper(
  state: NewspaperState,
  pageNumber: number,
  itemId: string,
): NewspaperState {
  const key = String(pageNumber);
  const existing = state.itemsByPage[key];
  if (!existing) {
    return state;
  }
  const remaining = existing.filter((entry) => entry.id !== itemId);
  const nextPages: Record<string, NewspaperItem[]> = {
    ...state.itemsByPage,
    [key]: remaining,
  };

  if (pageNumber === 1 && remaining.length === 0) {
    return { ...state, itemsByPage: shiftPagesBack(nextPages) };
  }
  return { ...state, itemsByPage: nextPages };
}

function shiftPagesBack(
  itemsByPage: Record<string, NewspaperItem[]>,
): Record<string, NewspaperItem[]> {
  const shifted: Record<string, NewspaperItem[]> = {};
  for (const [pageKey, items] of Object.entries(itemsByPage)) {
    const pageNum = Number.parseInt(pageKey, 10);
    if (Number.isFinite(pageNum) && pageNum > 1) {
      shifted[String(pageNum - 1)] = items;
    }
  }
  if (!shifted['1']) {
    shifted['1'] = [];
  }
  return shifted;
}

export function moveNewspaperItem(
  state: NewspaperState,
  fromPage: number,
  toPage: number,
  itemId: string,
  targetIndex?: number,
): NewspaperState {
  const fromKey = String(fromPage);
  const toKey = String(Math.max(1, toPage));
  const sourceList = [...(state.itemsByPage[fromKey] ?? [])];
  const foundIndex = sourceList.findIndex((item) => item.id === itemId);
  if (foundIndex === -1) {
    return state;
  }

  const [moved] = sourceList.splice(foundIndex, 1);
  if (!moved) {
    return state;
  }

  const nextPages: Record<string, NewspaperItem[]> = {
    ...state.itemsByPage,
    [fromKey]: sourceList,
  };
  const destList = fromKey === toKey ? sourceList : [...(state.itemsByPage[toKey] ?? [])];
  if (targetIndex !== undefined && targetIndex >= 0 && targetIndex <= destList.length) {
    destList.splice(targetIndex, 0, moved);
  } else {
    destList.push(moved);
  }
  nextPages[toKey] = destList;
  return { ...state, itemsByPage: nextPages };
}

const CENSORSHIP_PROMPTS: Record<CensorshipLevel, string> = {
  none: 'Cuenta la verdad con estilo periodístico objetivo, sin censura.',
  low: 'CENSURA BAJA: Suaviza detalles violentos pero mantén los hechos reales.',
  medium: 'CENSURA MEDIA: Evita críticas directas a la nobleza o la guardia.',
  high: 'CENSURA ALTA: Omite verdades incómodas para las autoridades e introduce sesgo oficialista.',
  extreme: 'CENSURA EXTREMA: Pura propaganda del régimen; oculta toda noticia negativa.',
};

const ARTICLE_KIND_PROMPTS: Record<AIArticleKind, { instruction: string; schemaHint: string }> = {
  news: {
    instruction: 'Redacta una noticia periodística de fantasía.',
    schemaHint: '{"title": "Titular", "body": "Cuerpo del artículo"}',
  },
  ad: {
    instruction: 'Redacta un anuncio publicitario breve y persuasivo para un negocio o posada.',
    schemaHint: '{"title": "Nombre del negocio", "body": "Texto publicitario"}',
  },
  wanted: {
    instruction: 'Redacta un cartel de Se Busca para un prófugo o criatura.',
    schemaHint: '{"title": "Nombre", "body": "Crímenes y descripción", "extra": "Recompensa"}',
  },
  decree: {
    instruction: 'Redacta un decreto oficial con tono autoritario.',
    schemaHint: '{"title": "Título del decreto", "body": "Mandato oficial", "extra": "Autoridad firmante"}',
  },
  obituary: {
    instruction: 'Redacta un obituario solemne en memoria de un personaje.',
    schemaHint: '{"title": "Nombre del difunto", "body": "Despedida", "extra": "Familia o gremio"}',
  },
};

export function buildNewspaperAIPrompt(params: {
  readonly kind: AIArticleKind;
  readonly censorship: CensorshipLevel;
  readonly maxChars: number;
  readonly topic: string;
  readonly town: string;
  readonly character: string;
  readonly tone: string;
}): { readonly systemPrompt: string; readonly userPrompt: string } {
  const kindSpec = ARTICLE_KIND_PROMPTS[params.kind];
  const systemPrompt = [
    'Eres redactor de un periódico impreso en un mundo de fantasía medieval.',
    kindSpec.instruction,
    CENSORSHIP_PROMPTS[params.censorship],
    `El cuerpo no debe superar ${Math.max(80, Math.min(2000, params.maxChars))} caracteres.`,
    `Responde ESTRICTAMENTE con un objeto JSON válido: ${kindSpec.schemaHint}`,
  ].join('\n');

  const segments = ['Genera el contenido con estos datos:'];
  if (params.topic.trim()) segments.push(`Tema: ${params.topic.trim()}.`);
  if (params.town.trim()) segments.push(`Ubicación: ${params.town.trim()}.`);
  if (params.character.trim()) segments.push(`Personaje: ${params.character.trim()}.`);
  if (params.tone.trim()) segments.push(`Tono: ${params.tone.trim()}.`);

  return { systemPrompt, userPrompt: segments.join(' ') };
}
