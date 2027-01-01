import { z } from 'zod';
import { parseSafeJson } from '@core/security/securityGuards';

export const RelationshipKindSchema = z.enum([
  'ally',
  'rival',
  'mentor',
  'family',
  'patron',
  'debt',
  'faction',
]);
export type RelationshipKind = z.infer<typeof RelationshipKindSchema>;

export const CharacterLinkSchema = z.object({
  id: z.string().min(1).max(128),
  entityName: z.string().min(1).max(120),
  role: z.string().max(120).default(''),
  faction: z.string().max(120).default(''),
  location: z.string().max(120).default(''),
  relationKind: RelationshipKindSchema.default('ally'),
  notes: z.string().max(500).default(''),
});
export type CharacterLink = z.infer<typeof CharacterLinkSchema>;

export const CharacterStatsSchema = z.object({
  str: z.coerce.number().int().min(1).max(30).default(10),
  dex: z.coerce.number().int().min(1).max(30).default(10),
  con: z.coerce.number().int().min(1).max(30).default(10),
  int: z.coerce.number().int().min(1).max(30).default(10),
  wis: z.coerce.number().int().min(1).max(30).default(10),
  cha: z.coerce.number().int().min(1).max(30).default(10),
});
export type CharacterStats = z.infer<typeof CharacterStatsSchema>;

export const CharacterSheetDataSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  playerName: z.string().max(120).default(''),
  system: z.enum(['dnd5e', 'pf2e', 'universal']).default('dnd5e'),
  ancestry: z.string().max(80).default(''),
  classRole: z.string().max(120).default(''),
  level: z.coerce.number().int().min(1).max(30).default(1),
  armorClass: z.coerce.number().int().min(1).max(50).default(12),
  maxHp: z.coerce.number().int().min(1).max(9999).default(10),
  hometown: z.string().max(120).default(''),
  faction: z.string().max(120).default(''),
  publicSummary: z.string().max(2000).default(''),
  dmNotes: z.string().max(4000).default(''),
  links: z.array(CharacterLinkSchema).max(50).default([]),
  stats: CharacterStatsSchema.default({}),
});
export type CharacterSheetData = z.infer<typeof CharacterSheetDataSchema>;

const SHA256_HEX_SCHEMA = z.string().regex(/^[a-f0-9]{64}$/);

export const HashHistoryEntrySchema = z.object({
  revision: z.number().int().min(1),
  previousHash: SHA256_HEX_SCHEMA.nullable(),
  currentHash: SHA256_HEX_SCHEMA,
  updatedAt: z.string(),
  note: z.string().max(240).default(''),
});
export type HashHistoryEntry = z.infer<typeof HashHistoryEntrySchema>;

export const StoredCharacterSheetSchema = z.object({
  data: CharacterSheetDataSchema,
  revision: z.number().int().min(1),
  previousHash: SHA256_HEX_SCHEMA.nullable(),
  currentHash: SHA256_HEX_SCHEMA,
  hashHistory: z.array(HashHistoryEntrySchema).max(100).default([]),
  updatedAt: z.string(),
});
export type StoredCharacterSheet = z.infer<typeof StoredCharacterSheetSchema>;

export const SignedCharacterSheetEnvelopeSchema = z.object({
  format: z.literal('the-realms-herald.character-sheet'),
  schemaVersion: z.literal(1),
  revision: z.number().int().min(1),
  previousHash: SHA256_HEX_SCHEMA.nullable(),
  currentHash: SHA256_HEX_SCHEMA,
  exportedAt: z.string(),
  sheet: CharacterSheetDataSchema,
});
export type SignedCharacterSheetEnvelope = z.infer<typeof SignedCharacterSheetEnvelopeSchema>;

export const WorldNpcEntitySchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  role: z.string().max(120).default(''),
  faction: z.string().max(120).default(''),
  location: z.string().max(120).default(''),
  linkedCharacterIds: z.array(z.string()).default([]),
  notes: z.string().max(1000).default(''),
  updatedAt: z.string(),
});
export type WorldNpcEntity = z.infer<typeof WorldNpcEntitySchema>;

export const WorldRelationshipSchema = z.object({
  id: z.string().min(1).max(128),
  fromCharacterId: z.string().min(1).max(128),
  fromCharacterName: z.string().min(1).max(120),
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

export const CharactersStateSchema = z.object({
  sheets: z.array(StoredCharacterSheetSchema).default([]),
});
export type CharactersState = z.infer<typeof CharactersStateSchema>;

export type SheetImportStatus =
  | 'valid_new'
  | 'valid_update'
  | 'duplicate'
  | 'tampered'
  | 'chain_mismatch'
  | 'untracked_revision';

export interface SheetImportVerification {
  readonly status: SheetImportStatus;
  readonly envelope: SignedCharacterSheetEnvelope;
  readonly recomputedHash: string;
  readonly existingSheet: StoredCharacterSheet | null;
  readonly expectedPreviousHash: string | null;
  readonly expectedRevision: number;
  readonly reason: string;
}

export function canonicalizeJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const body = entries
    .map(([key, val]) => `${JSON.stringify(key)}:${canonicalizeJson(val)}`)
    .join(',');
  return `{${body}}`;
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function formatShortHashCode(hash: string | null): string {
  if (!hash) {
    return 'GENESIS';
  }
  const head = hash.slice(0, 12).toUpperCase();
  return `TRH-${head.slice(0, 4)}-${head.slice(4, 8)}-${head.slice(8, 12)}`;
}

export async function computeSheetHash(
  revision: number,
  previousHash: string | null,
  sheet: CharacterSheetData,
): Promise<string> {
  const validated = CharacterSheetDataSchema.parse(sheet);
  const canonical = canonicalizeJson({ revision, previousHash, sheet: validated });
  return sha256Hex(canonical);
}

export async function sealCharacterSheet(
  rawData: CharacterSheetData,
  previousStored: StoredCharacterSheet | null,
  note: string = 'Actualización de ficha',
): Promise<StoredCharacterSheet> {
  const data = CharacterSheetDataSchema.parse(rawData);
  const revision = previousStored ? previousStored.revision + 1 : 1;
  const previousHash = previousStored ? previousStored.currentHash : null;
  const currentHash = await computeSheetHash(revision, previousHash, data);
  const nowIso = new Date().toISOString();

  const historyEntry: HashHistoryEntry = {
    revision,
    previousHash,
    currentHash,
    updatedAt: nowIso,
    note,
  };

  return {
    data,
    revision,
    previousHash,
    currentHash,
    hashHistory: [historyEntry, ...(previousStored?.hashHistory ?? [])].slice(0, 100),
    updatedAt: nowIso,
  };
}

export function buildSignedEnvelope(stored: StoredCharacterSheet): SignedCharacterSheetEnvelope {
  return SignedCharacterSheetEnvelopeSchema.parse({
    format: 'the-realms-herald.character-sheet',
    schemaVersion: 1,
    revision: stored.revision,
    previousHash: stored.previousHash,
    currentHash: stored.currentHash,
    exportedAt: new Date().toISOString(),
    sheet: stored.data,
  });
}

export async function verifyImportedSheetEnvelope(
  rawJson: string,
  existingSheets: readonly StoredCharacterSheet[],
): Promise<SheetImportVerification> {
  const parsed = parseSafeJson(rawJson);
  const envelope = SignedCharacterSheetEnvelopeSchema.parse(parsed);
  const recomputedHash = await computeSheetHash(
    envelope.revision,
    envelope.previousHash,
    envelope.sheet,
  );
  const existing = existingSheets.find((item) => item.data.id === envelope.sheet.id) ?? null;

  if (recomputedHash !== envelope.currentHash) {
    return {
      status: 'tampered',
      envelope,
      recomputedHash,
      existingSheet: existing,
      expectedPreviousHash: existing ? existing.currentHash : null,
      expectedRevision: existing ? existing.revision + 1 : 1,
      reason: 'El código de seguridad posterior (currentHash) no coincide con el contenido de la ficha.',
    };
  }

  return evaluateChainContinuity(envelope, recomputedHash, existing);
}

function evaluateChainContinuity(
  envelope: SignedCharacterSheetEnvelope,
  recomputedHash: string,
  existing: StoredCharacterSheet | null,
): SheetImportVerification {
  if (!existing) {
    const isGenesis = envelope.previousHash === null && envelope.revision === 1;
    return {
      status: isGenesis ? 'valid_new' : 'untracked_revision',
      envelope,
      recomputedHash,
      existingSheet: null,
      expectedPreviousHash: null,
      expectedRevision: 1,
      reason: isGenesis
        ? 'Ficha nueva íntegra (Revisión 1 · GENESIS).'
        : `La ficha declara revisión #${envelope.revision} con un hash previo desconocido en esta campaña.`,
    };
  }

  if (envelope.currentHash === existing.currentHash) {
    return {
      status: 'duplicate',
      envelope,
      recomputedHash,
      existingSheet: existing,
      expectedPreviousHash: existing.currentHash,
      expectedRevision: existing.revision + 1,
      reason: `Esta revisión (#${envelope.revision}) ya se encuentra cargada en la campaña.`,
    };
  }

  const isExactNext =
    envelope.previousHash === existing.currentHash && envelope.revision === existing.revision + 1;

  if (isExactNext) {
    return {
      status: 'valid_update',
      envelope,
      recomputedHash,
      existingSheet: existing,
      expectedPreviousHash: existing.currentHash,
      expectedRevision: existing.revision + 1,
      reason: `Cadena de seguridad intacta (Rev #${existing.revision} → #${envelope.revision}).`,
    };
  }

  return {
    status: 'chain_mismatch',
    envelope,
    recomputedHash,
    existingSheet: existing,
    expectedPreviousHash: existing.currentHash,
    expectedRevision: existing.revision + 1,
    reason: `Salto de integridad detectado: se esperaba hash previo ${formatShortHashCode(existing.currentHash)} (Rev #${existing.revision + 1}), pero la ficha trae ${formatShortHashCode(envelope.previousHash)} (Rev #${envelope.revision}).`,
  };
}

export function syncWorldEntitiesFromRoster(
  sheets: readonly StoredCharacterSheet[],
  existingNpcs: readonly WorldNpcEntity[],
): WorldEntitiesState {
  const npcMap = new Map<string, WorldNpcEntity>();
  for (const npc of existingNpcs) {
    npcMap.set(npc.name.trim().toLowerCase(), { ...npc, linkedCharacterIds: [] });
  }

  const relationships: WorldRelationship[] = [];
  const nowIso = new Date().toISOString();

  for (const sheet of sheets) {
    for (const link of sheet.data.links) {
      const normalized = link.entityName.trim().toLowerCase();
      if (!normalized) continue;

      const prev = npcMap.get(normalized);
      const linkedIds = new Set(prev?.linkedCharacterIds ?? []);
      linkedIds.add(sheet.data.id);

      npcMap.set(normalized, {
        id: prev?.id ?? `npc-${normalized.replace(/[^a-z0-9]+/g, '-')}`,
        name: link.entityName.trim(),
        role: link.role.trim() || prev?.role || '',
        faction: link.faction.trim() || prev?.faction || '',
        location: link.location.trim() || prev?.location || sheet.data.hometown,
        linkedCharacterIds: [...linkedIds],
        notes: link.notes.trim() || prev?.notes || '',
        updatedAt: nowIso,
      });

      relationships.push({
        id: `rel-${sheet.data.id}-${link.id}`,
        fromCharacterId: sheet.data.id,
        fromCharacterName: sheet.data.name,
        toEntityName: link.entityName.trim(),
        kind: link.relationKind,
        notes: link.notes.trim(),
      });
    }
  }

  return {
    npcs: [...npcMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
    relationships,
  };
}
