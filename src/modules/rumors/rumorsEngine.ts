import { z } from 'zod';
import { aiService, type AIProviderPort } from '@core/ai/AIService';
import type { RumorCategory, RumorEntry, RumorVeracity } from '@core/campaign/schemas';
import { defaultDiceEngine, type DiceEngine } from '@core/dice/DiceEngine';
import type { SupportedLocale } from '@core/i18n/translations';
import { PLOT_HOOKS, RUMOR_DEFAULTS, RUMOR_TEMPLATES } from './data/rumorTemplates';

export interface GenerateRumorParams {
  readonly town: string;
  readonly npcName: string;
  readonly npcRole: string;
  readonly category: RumorCategory;
  readonly veracity: RumorVeracity;
  readonly locale: SupportedLocale;
}

const AIRumorResponseSchema = z.object({
  rumor: z.string().min(5).max(1500),
  hook: z.string().min(5).max(1500),
});

function buildVeracityGuidance(veracity: RumorVeracity): string {
  if (veracity === 'true') return 'El rumor debe ser fundamentalmente verdadero.';
  if (veracity === 'false') return 'El rumor debe ser falso o una distracción interesada.';
  return 'El rumor debe mezclar una verdad parcial con una exageración de taberna.';
}

export async function generateRumorEntry(
  params: GenerateRumorParams,
  dice: DiceEngine = defaultDiceEngine,
  provider: AIProviderPort = aiService,
): Promise<RumorEntry> {
  const town = params.town.trim() || RUMOR_DEFAULTS.town[params.locale];
  const npcName = params.npcName.trim() || RUMOR_DEFAULTS.npcName[params.locale];
  const npcRole = params.npcRole.trim() || RUMOR_DEFAULTS.npcRole[params.locale];

  if (provider.isConfigured()) {
    const aiEntry = await tryGenerateWithAI({ ...params, town, npcName, npcRole }, provider);
    if (aiEntry) {
      return aiEntry;
    }
  }

  return generateProceduralRumor({ ...params, town, npcName, npcRole }, dice);
}

async function tryGenerateWithAI(
  params: GenerateRumorParams,
  provider: AIProviderPort,
): Promise<RumorEntry | null> {
  const langLabel = params.locale === 'es' ? 'Español' : 'English';
  const systemPrompt = [
    'Eres un experto Dungeon Master para juegos de rol de fantasía.',
    `Responde estrictamente en JSON: {"rumor": "...", "hook": "..."}. Idioma: ${langLabel}.`,
    `Temática: ${params.category}. ${buildVeracityGuidance(params.veracity)}`,
  ].join(' ');
  const userPrompt = `Ciudad: ${params.town}\nPNJ: ${params.npcName}\nRol: ${params.npcRole}`;

  try {
    const parsed = await provider.generateJson(systemPrompt, userPrompt, AIRumorResponseSchema);
    return {
      id: `rumor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      town: params.town,
      npcName: params.npcName,
      npcRole: params.npcRole,
      category: params.category,
      veracity: params.veracity,
      rumorText: parsed.rumor,
      dmNotes: parsed.hook,
      source: 'ai',
      createdAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function generateProceduralRumor(
  params: GenerateRumorParams,
  dice: DiceEngine = defaultDiceEngine,
): RumorEntry {
  const templates = RUMOR_TEMPLATES[params.locale];
  const hooks = PLOT_HOOKS[params.locale];

  const chosenTemplate = dice.pickRandom(templates);
  const chosenHook = dice.pickRandom(hooks);
  const rumorText = chosenTemplate
    .replaceAll('{townName}', params.town)
    .replaceAll('{npcName}', params.npcName)
    .replaceAll('{npcRole}', params.npcRole);

  return {
    id: `rumor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    town: params.town,
    npcName: params.npcName,
    npcRole: params.npcRole,
    category: params.category,
    veracity: params.veracity,
    rumorText,
    dmNotes: chosenHook,
    source: 'procedural',
    createdAt: new Date().toISOString(),
  };
}

export function reorderRumorList(
  list: readonly RumorEntry[],
  fromIndex: number,
  toIndex: number,
): RumorEntry[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length
  ) {
    return [...list];
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  if (!moved) {
    return [...list];
  }
  next.splice(toIndex, 0, moved);
  return next;
}
