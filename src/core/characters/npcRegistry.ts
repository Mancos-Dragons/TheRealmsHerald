import { z } from 'zod';

export const NpcDispositionSchema = z.enum(['ally', 'neutral', 'hostile', 'unknown']);
export type NpcDisposition = z.infer<typeof NpcDispositionSchema>;

export const NpcStatusSchema = z.enum(['alive', 'missing', 'deceased']);
export type NpcStatus = z.infer<typeof NpcStatusSchema>;

export const RelationshipKindSchema = z.enum([
  'ally',
  'rival',
  'mentor',
  'family',
  'patron',
  'debt',
  'faction',
  'contact',
]);
export type RelationshipKind = z.infer<typeof RelationshipKindSchema>;

export const WorldNpcEntitySchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  role: z.string().max(120).default(''),
  faction: z.string().max(120).default(''),
  kingdom: z.string().max(120).default(''),
  domain: z.string().max(120).default(''),
  location: z.string().max(120).default(''),
  disposition: NpcDispositionSchema.default('neutral'),
  status: NpcStatusSchema.default('alive'),
  traits: z.string().max(400).default(''),
  tags: z.array(z.string().max(40)).max(20).default([]),
  linkedCharacterIds: z.array(z.string()).default([]),
  notes: z.string().max(1500).default(''),
  gmSecrets: z.string().max(2500).default(''),
  updatedAt: z.string(),
});
export type WorldNpcEntity = z.infer<typeof WorldNpcEntitySchema>;

export const WorldRelationshipSchema = z.object({
  id: z.string().min(1).max(128),
  fromCharacterId: z.string().min(1).max(128),
  fromCharacterName: z.string().min(1).max(120),
  toNpcId: z.string().max(128).default(''),
  toEntityName: z.string().min(1).max(120),
  kind: RelationshipKindSchema,
  notes: z.string().max(500).default(''),
});
export type WorldRelationship = z.infer<typeof WorldRelationshipSchema>;

export const WorldEntitiesStateSchema = z.object({
  npcs: z.array(WorldNpcEntitySchema).default([]),
  relationships: z.array(WorldRelationshipSchema).default([]),
});
export type WorldEntitiesState = z.infer<typeof WorldEntitiesStateSchema>;

export interface NpcSearchFilter {
  readonly query?: string;
  readonly faction?: string;
  readonly kingdom?: string;
  readonly domain?: string;
  readonly disposition?: NpcDisposition | 'all';
  readonly status?: NpcStatus | 'all';
}

export interface NpcFacetOptions {
  readonly factions: readonly string[];
  readonly kingdoms: readonly string[];
  readonly domains: readonly string[];
}

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function matchesFacet(value: string, filterValue: string | undefined): boolean {
  if (!filterValue || filterValue === 'all') {
    return true;
  }
  return normalizeSearchText(value) === normalizeSearchText(filterValue);
}

function matchesNpcQuery(npc: WorldNpcEntity, normalizedQuery: string): boolean {
  if (!normalizedQuery) {
    return true;
  }
  const haystack = normalizeSearchText(
    [
      npc.name,
      npc.role,
      npc.faction,
      npc.kingdom,
      npc.domain,
      npc.location,
      npc.traits,
      npc.notes,
      ...npc.tags,
    ].join(' '),
  );
  return normalizedQuery
    .split(/\s+/)
    .every((token) => haystack.includes(token));
}

export function filterWorldNpcs(
  npcs: readonly WorldNpcEntity[],
  filter: NpcSearchFilter,
): readonly WorldNpcEntity[] {
  const normalizedQuery = normalizeSearchText(filter.query ?? '');
  return npcs.filter((npc) => {
    if (!matchesFacet(npc.faction, filter.faction)) return false;
    if (!matchesFacet(npc.kingdom, filter.kingdom)) return false;
    if (!matchesFacet(npc.domain, filter.domain)) return false;
    if (filter.disposition && filter.disposition !== 'all' && npc.disposition !== filter.disposition) {
      return false;
    }
    if (filter.status && filter.status !== 'all' && npc.status !== filter.status) {
      return false;
    }
    return matchesNpcQuery(npc, normalizedQuery);
  });
}

function collectUniqueSorted(values: readonly string[]): readonly string[] {
  const seen = new Map<string, string>();
  for (const raw of values) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = normalizeSearchText(trimmed);
    if (!seen.has(key)) {
      seen.set(key, trimmed);
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export function extractNpcFacets(npcs: readonly WorldNpcEntity[]): NpcFacetOptions {
  return {
    factions: collectUniqueSorted(npcs.map((n) => n.faction)),
    kingdoms: collectUniqueSorted(npcs.map((n) => n.kingdom)),
    domains: collectUniqueSorted(npcs.map((n) => n.domain)),
  };
}

export function createStarterCampaignNpcs(nowIso: string = new Date().toISOString()): WorldNpcEntity[] {
  return [
    {
      id: 'npc-capitana-valen',
      name: 'Capitana Valen de Oakhaven',
      role: 'Comandante de la Guardia',
      faction: 'Guardia de Vado Verde',
      kingdom: 'Reino de Valoria',
      domain: 'Marca de Vado Verde',
      location: 'Bastión del Puente',
      disposition: 'ally',
      status: 'alive',
      traits: 'Pragmática, voz grave, nunca abandona su espada corta de plata.',
      tags: ['guardia', 'ley', 'mentor'],
      linkedCharacterIds: [],
      notes: 'Supervisa las patrullas del camino norte y paga recompensas por información verificable.',
      gmSecrets: 'Sospecha que un concejal vende los horarios de relevo a contrabandistas.',
      updatedAt: nowIso,
    },
    {
      id: 'npc-bardo-corvus',
      name: 'Corvus Pluma Negra',
      role: 'Editor y Cronista Callejero',
      faction: 'Prensa Libre de la Capital',
      kingdom: 'Reino de Valoria',
      domain: 'Marca de Vado Verde',
      location: 'Imprenta del Conejo',
      disposition: 'ally',
      status: 'alive',
      traits: 'Dedos manchados de tinta, mirada inquieta, habla en metáforas.',
      tags: ['prensa', 'rumores', 'informante'],
      linkedCharacterIds: [],
      notes: 'Recoge noticias de tabernas y compra primicias para La Voz del Conejo.',
      gmSecrets: 'Mantiene una red de palomas mensajeras oculta en el campanario viejo.',
      updatedAt: nowIso,
    },
    {
      id: 'npc-maestra-torra',
      name: 'Maestra Torra Yunqueferro',
      role: 'Maestra Herrera',
      faction: 'Gremio de Forjadores',
      kingdom: 'Reino de Valoria',
      domain: 'Tierras Altas del Hierro',
      location: 'Fragua del Río Frío',
      disposition: 'neutral',
      status: 'alive',
      traits: 'Exigente con la calidad del acero, ríe fuerte ante regateos honestos.',
      tags: ['comercio', 'forja', 'gremio'],
      linkedCharacterIds: [],
      notes: 'Forja armas plateadas y repara armaduras pesadas bajo encargo.',
      gmSecrets: 'Guarda un lingote de hierro meteórico reclamado por dos facciones rivales.',
      updatedAt: nowIso,
    },
    {
      id: 'npc-lord-maren',
      name: 'Lord Maren Solis',
      role: 'Magistrado de Aduanas',
      faction: 'Corona de Valoria',
      kingdom: 'Reino de Valoria',
      domain: 'Dominio Real del Sol',
      location: 'Ciudadela Blanca',
      disposition: 'neutral',
      status: 'alive',
      traits: 'Etiqueta impecable, anillos de sello en ambos pulgares, tono frío.',
      tags: ['nobleza', 'impuestos', 'política'],
      linkedCharacterIds: [],
      notes: 'Emite salvoconductos, decretos fiscales y licencias de mercenarios.',
      gmSecrets: 'Financia en secreto una expedición hacia las ruinas del norte.',
      updatedAt: nowIso,
    },
    {
      id: 'npc-sylva-ceniza',
      name: 'Sylva Ceniza',
      role: 'Archivista de Runas',
      faction: 'Círculo del Roble Gris',
      kingdom: 'Confederación de Bruma',
      domain: 'Bosque de Ceniza',
      location: 'Torre de los Ecos',
      disposition: 'neutral',
      status: 'alive',
      traits: 'Serena, lleva un farol apagado que se enciende cerca de magia ilusoria.',
      tags: ['arcano', 'erudita', 'bosque'],
      linkedCharacterIds: [],
      notes: 'Traduce grimorios antiguos e identifica reliquias a cambio de favores.',
      gmSecrets: 'Sabe que los destellos esmeralda del norte responden a un sello debilitado.',
      updatedAt: nowIso,
    },
    {
      id: 'npc-vesper-doblón',
      name: 'Vesper "Doble Moneda"',
      role: 'Corredora de Favores',
      faction: 'Cofradía de la Moneda Rota',
      kingdom: 'Confederación de Bruma',
      domain: 'Puerto Niebla',
      location: 'Taberna El Ancla Rota',
      disposition: 'hostile',
      status: 'alive',
      traits: 'Sonrisa cortés, nunca se sienta de espaldas a una puerta.',
      tags: ['bajos fondos', 'contrabando', 'deudas'],
      linkedCharacterIds: [],
      notes: 'Consigue documentos falsos, pasajes en barco y deudas difíciles de cobrar.',
      gmSecrets: 'Tiene en su poder un pagaré firmado por un aliado cercano del grupo.',
      updatedAt: nowIso,
    },
  ];
}
