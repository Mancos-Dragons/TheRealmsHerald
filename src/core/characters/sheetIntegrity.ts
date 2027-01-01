import { z } from 'zod';
import {
  RelationshipKindSchema,
  type WorldEntitiesState,
  type WorldNpcEntity,
  type WorldRelationship,
} from '@core/characters/npcRegistry';
import {
  BUILT_IN_SHEET_TEMPLATES,
  ProficiencyStateSchema,
  SheetTemplateSchema,
  VitalValueSchema,
  buildDefaultValuesForTemplate,
  findSheetTemplate,
  type SheetTemplate,
} from '@core/characters/sheetTemplates';
import { parseSafeJson } from '@core/security/securityGuards';

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const SECURITY_CODE_REGEX = /^TRH-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function generateSecurityCode(randomValues?: Uint8Array): string {
  const bytes = randomValues ?? new Uint8Array(8);
  if (!randomValues) {
    crypto.getRandomValues(bytes);
  }
  const chars: string[] = [];
  for (let i = 0; i < 8; i++) {
    const byte = bytes[i] ?? 0;
    chars.push(CODE_ALPHABET[byte % CODE_ALPHABET.length] ?? 'A');
  }
  return `TRH-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}`;
}

export function normalizeSecurityCode(code: string | null | undefined): string {
  return (code ?? '').trim().toUpperCase();
}

export function isValidSecurityCodeFormat(code: string): boolean {
  return SECURITY_CODE_REGEX.test(normalizeSecurityCode(code));
}

export const CharacterNpcLinkSchema = z.object({
  id: z.string().min(1).max(128),
  npcId: z.string().max(128).default(''),
  entityName: z.string().min(1).max(120),
  role: z.string().max(120).default(''),
  faction: z.string().max(120).default(''),
  kingdom: z.string().max(120).default(''),
  domain: z.string().max(120).default(''),
  location: z.string().max(120).default(''),
  relationKind: RelationshipKindSchema.default('ally'),
  notes: z.string().max(500).default(''),
});
export type CharacterNpcLink = z.infer<typeof CharacterNpcLinkSchema>;

export const CharacterSheetDataSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  playerName: z.string().max(120).default(''),
  templateId: z.string().min(1).max(80).default('dnd5e'),
  templateName: z.string().min(2).max(80).default('D&D 5ª Edición'),
  templateVersion: z.coerce.number().int().min(1).max(999).default(1),
  ancestry: z.string().max(80).default(''),
  classRole: z.string().max(120).default(''),
  hometown: z.string().max(120).default(''),
  faction: z.string().max(120).default(''),
  attributes: z.record(z.string(), z.coerce.number().int().min(-50).max(999)).default({
    str: 10,
    dex: 10,
    con: 10,
    int: 10,
    wis: 10,
    cha: 10,
  }),
  vitals: z.record(z.string(), VitalValueSchema).default({
    level: { current: 1 },
    proficiencyBonus: { current: 2 },
    armorClass: { current: 12 },
    hp: { current: 10, max: 10 },
    speed: { current: 30 },
  }),
  proficiencies: z.record(z.string(), ProficiencyStateSchema).default({}),
  customFields: z.record(z.string(), z.string().max(500)).default({}),
  features: z.string().max(6000).default(''),
  equipment: z.string().max(6000).default(''),
  spellsAndResources: z.string().max(6000).default(''),
  publicSummary: z.string().max(2000).default(''),
  dmNotes: z.string().max(4000).default(''),
  links: z.array(CharacterNpcLinkSchema).max(60).default([]),
});
export type CharacterSheetData = z.infer<typeof CharacterSheetDataSchema>;

export const SecurityCodeHistoryEntrySchema = z.object({
  syncVersion: z.number().int().min(1),
  previousCode: z.string().nullable(),
  issuedCode: z.string().min(4).max(40),
  action: z.enum(['created', 'dm_edit', 'verified_import', 'forced_import']),
  updatedAt: z.string(),
  note: z.string().max(240).default(''),
});
export type SecurityCodeHistoryEntry = z.infer<typeof SecurityCodeHistoryEntrySchema>;

export const StoredCharacterSheetSchema = z.object({
  data: CharacterSheetDataSchema,
  syncVersion: z.coerce.number().int().min(1).default(1),
  previousSecurityCode: z.string().nullable().default(null),
  currentSecurityCode: z.string().min(4).max(40).default('TRH-INIT-0001'),
  codeHistory: z.array(SecurityCodeHistoryEntrySchema).max(100).default([]),
  updatedAt: z.string(),
});
export type StoredCharacterSheet = z.infer<typeof StoredCharacterSheetSchema>;

export const CharactersStateSchema = z.object({
  sheets: z.array(StoredCharacterSheetSchema).default([]),
  customTemplates: z.array(SheetTemplateSchema).max(50).default([]),
});
export type CharactersState = z.infer<typeof CharactersStateSchema>;

export const SheetTemplateDescriptorSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(2).max(80),
  version: z.coerce.number().int().min(1).max(999).default(1),
  isBuiltIn: z.boolean().default(false),
  definition: SheetTemplateSchema.optional(),
});
export type SheetTemplateDescriptor = z.infer<typeof SheetTemplateDescriptorSchema>;

export const CharacterSheetFileEnvelopeSchema = z.object({
  format: z.literal('the-realms-herald.character-sheet'),
  schemaVersion: z.literal(2),
  template: SheetTemplateDescriptorSchema,
  syncVersion: z.coerce.number().int().min(1),
  securityCode: z.string().min(4).max(40),
  previousSecurityCode: z.string().nullable().default(null),
  exportedAt: z.string(),
  sheet: CharacterSheetDataSchema,
});
export type CharacterSheetFileEnvelope = z.infer<typeof CharacterSheetFileEnvelopeSchema>;

export type SheetImportMode = 'new' | 'update';

export type SheetImportStatus =
  | 'valid_new'
  | 'valid_update'
  | 'incompatible_template'
  | 'already_exists'
  | 'target_not_found'
  | 'stale_code'
  | 'code_mismatch';

export interface SheetImportVerification {
  readonly status: SheetImportStatus;
  readonly importMode: SheetImportMode;
  readonly envelope: CharacterSheetFileEnvelope;
  readonly expectedTemplate: SheetTemplate;
  readonly targetSheet: StoredCharacterSheet | null;
  readonly expectedSecurityCode: string | null;
  readonly previousSecurityCode: string | null;
  readonly receivedSecurityCode: string;
  readonly compatibilityIssues: readonly string[];
  readonly reason: string;
}

export function createBlankCharacterForTemplate(
  template: SheetTemplate = BUILT_IN_SHEET_TEMPLATES[0]!,
): CharacterSheetData {
  const defaults = buildDefaultValuesForTemplate(template);
  return CharacterSheetDataSchema.parse({
    id: `pc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    playerName: '',
    templateId: template.id,
    templateName: template.name,
    templateVersion: template.version,
    ancestry: '',
    classRole: '',
    hometown: '',
    faction: '',
    ...defaults,
    features: '',
    equipment: '',
    spellsAndResources: '',
    publicSummary: '',
    dmNotes: '',
    links: [],
  });
}

export function saveCharacterWithRotatedCode(params: {
  readonly rawData: CharacterSheetData;
  readonly existing: StoredCharacterSheet | null;
  readonly action: 'created' | 'dm_edit' | 'verified_import' | 'forced_import';
  readonly note?: string;
  readonly codeGenerator?: () => string;
}): StoredCharacterSheet {
  const data = CharacterSheetDataSchema.parse(params.rawData);
  const previousCode = params.existing ? params.existing.currentSecurityCode : null;
  const issuedCode = (params.codeGenerator ?? generateSecurityCode)();
  const syncVersion = params.existing ? params.existing.syncVersion + 1 : 1;
  const nowIso = new Date().toISOString();

  const historyEntry: SecurityCodeHistoryEntry = {
    syncVersion,
    previousCode,
    issuedCode,
    action: params.action,
    updatedAt: nowIso,
    note: params.note ?? 'Actualización de ficha',
  };

  return {
    data,
    syncVersion,
    previousSecurityCode: previousCode,
    currentSecurityCode: issuedCode,
    codeHistory: [historyEntry, ...(params.existing?.codeHistory ?? [])].slice(0, 100),
    updatedAt: nowIso,
  };
}

export function buildCharacterSheetEnvelope(
  stored: StoredCharacterSheet,
  template: SheetTemplate,
): CharacterSheetFileEnvelope {
  return CharacterSheetFileEnvelopeSchema.parse({
    format: 'the-realms-herald.character-sheet',
    schemaVersion: 2,
    template: {
      id: template.id,
      name: template.name,
      version: template.version,
      isBuiltIn: template.isBuiltIn,
      definition: template.isBuiltIn ? undefined : template,
    },
    syncVersion: stored.syncVersion,
    securityCode: stored.currentSecurityCode,
    previousSecurityCode: stored.previousSecurityCode,
    exportedAt: new Date().toISOString(),
    sheet: stored.data,
  });
}

export function validateTemplateCompatibility(
  envelope: CharacterSheetFileEnvelope,
  expectedTemplate: SheetTemplate,
): readonly string[] {
  const issues: string[] = [];
  const fileTpl = envelope.template;
  const sameId = fileTpl.id === expectedTemplate.id;
  const sameName =
    fileTpl.name.trim().toLowerCase() === expectedTemplate.name.trim().toLowerCase();

  if (!sameId || !sameName) {
    issues.push(
      `Plantilla incompatible: se esperaba "${expectedTemplate.name}" (${expectedTemplate.id}), pero el archivo pertenece a "${fileTpl.name}" (${fileTpl.id}).`,
    );
  }

  const missingAttrs = expectedTemplate.attributes
    .filter((attr) => !(attr.key in envelope.sheet.attributes))
    .map((attr) => attr.label);
  if (missingAttrs.length > 0) {
    issues.push(`Faltan atributos esperados por "${expectedTemplate.name}": ${missingAttrs.join(', ')}.`);
  }

  const missingVitals = expectedTemplate.vitals
    .filter((vital) => !(vital.key in envelope.sheet.vitals))
    .map((vital) => vital.label);
  if (missingVitals.length > 0) {
    issues.push(`Faltan valores vitales esperados por "${expectedTemplate.name}": ${missingVitals.join(', ')}.`);
  }

  return issues;
}

export function verifyCharacterSheetImport(params: {
  readonly rawJson: string;
  readonly importMode: SheetImportMode;
  readonly expectedTemplateId: string;
  readonly targetCharacterId?: string | null;
  readonly existingSheets: readonly StoredCharacterSheet[];
  readonly customTemplates: readonly SheetTemplate[];
}): SheetImportVerification {
  const parsed = parseSafeJson(params.rawJson);
  const envelope = CharacterSheetFileEnvelopeSchema.parse(parsed);
  const expectedTemplate = findSheetTemplate(params.expectedTemplateId, params.customTemplates);

  if (!expectedTemplate) {
    throw new Error(`La plantilla esperada "${params.expectedTemplateId}" no existe en la campaña.`);
  }

  const compatibilityIssues = validateTemplateCompatibility(envelope, expectedTemplate);
  const targetSheet = resolveTargetSheet(
    params.importMode,
    params.targetCharacterId,
    envelope.sheet.id,
    params.existingSheets,
  );

  if (compatibilityIssues.length > 0) {
    return buildVerificationResult({
      status: 'incompatible_template',
      importMode: params.importMode,
      envelope,
      expectedTemplate,
      targetSheet,
      compatibilityIssues,
      reason: compatibilityIssues[0] ?? 'La ficha no es compatible con la plantilla seleccionada.',
    });
  }

  if (params.importMode === 'new') {
    return verifyNewCharacterImport(envelope, expectedTemplate, targetSheet);
  }

  return verifyExistingCharacterUpdate(envelope, expectedTemplate, targetSheet);
}

function resolveTargetSheet(
  importMode: SheetImportMode,
  targetCharacterId: string | null | undefined,
  fileSheetId: string,
  existingSheets: readonly StoredCharacterSheet[],
): StoredCharacterSheet | null {
  if (importMode === 'update' && targetCharacterId) {
    return existingSheets.find((item) => item.data.id === targetCharacterId) ?? null;
  }
  return existingSheets.find((item) => item.data.id === fileSheetId) ?? null;
}

function verifyNewCharacterImport(
  envelope: CharacterSheetFileEnvelope,
  expectedTemplate: SheetTemplate,
  duplicateSheet: StoredCharacterSheet | null,
): SheetImportVerification {
  if (duplicateSheet) {
    return buildVerificationResult({
      status: 'already_exists',
      importMode: 'new',
      envelope,
      expectedTemplate,
      targetSheet: duplicateSheet,
      compatibilityIssues: [],
      reason: `El personaje "${duplicateSheet.data.name}" ya existe en la campaña. Cambia el modo a "Actualizar existente" para verificar su código de seguridad.`,
    });
  }

  return buildVerificationResult({
    status: 'valid_new',
    importMode: 'new',
    envelope,
    expectedTemplate,
    targetSheet: null,
    compatibilityIssues: [],
    reason: `Ficha compatible con "${expectedTemplate.name}". Lista para cargarse como personaje nuevo y recibir su primer código de control del DM.`,
  });
}

function verifyExistingCharacterUpdate(
  envelope: CharacterSheetFileEnvelope,
  expectedTemplate: SheetTemplate,
  targetSheet: StoredCharacterSheet | null,
): SheetImportVerification {
  if (!targetSheet) {
    return buildVerificationResult({
      status: 'target_not_found',
      importMode: 'update',
      envelope,
      expectedTemplate,
      targetSheet: null,
      compatibilityIssues: [],
      reason: 'No se encontró el personaje destino en la campaña. Selecciona el personaje a actualizar o cárgalo como nuevo.',
    });
  }

  const received = normalizeSecurityCode(envelope.securityCode);
  const expected = normalizeSecurityCode(targetSheet.currentSecurityCode);
  const previous = normalizeSecurityCode(targetSheet.previousSecurityCode);

  if (received === expected) {
    return buildVerificationResult({
      status: 'valid_update',
      importMode: 'update',
      envelope,
      expectedTemplate,
      targetSheet,
      compatibilityIssues: [],
      reason: `Código verificado (${received}). Coincide con la última carga del DM; al confirmar se actualizará la ficha y se generará un nuevo código.`,
    });
  }

  if (previous && received === previous) {
    return buildVerificationResult({
      status: 'stale_code',
      importMode: 'update',
      envelope,
      expectedTemplate,
      targetSheet,
      compatibilityIssues: [],
      reason: `Código desactualizado: el archivo trae ${received} (versión anterior), pero el DM espera ${expected}. Faltó partir de la última ficha sincronizada.`,
    });
  }

  return buildVerificationResult({
    status: 'code_mismatch',
    importMode: 'update',
    envelope,
    expectedTemplate,
    targetSheet,
    compatibilityIssues: [],
    reason: `Código de seguridad no coincide: se esperaba ${expected}, pero el archivo trae ${received}. Posible modificación externa no autorizada o copia desfasada.`,
  });
}

function buildVerificationResult(params: {
  readonly status: SheetImportStatus;
  readonly importMode: SheetImportMode;
  readonly envelope: CharacterSheetFileEnvelope;
  readonly expectedTemplate: SheetTemplate;
  readonly targetSheet: StoredCharacterSheet | null;
  readonly compatibilityIssues: readonly string[];
  readonly reason: string;
}): SheetImportVerification {
  return {
    status: params.status,
    importMode: params.importMode,
    envelope: params.envelope,
    expectedTemplate: params.expectedTemplate,
    targetSheet: params.targetSheet,
    expectedSecurityCode: params.targetSheet?.currentSecurityCode ?? null,
    previousSecurityCode: params.targetSheet?.previousSecurityCode ?? null,
    receivedSecurityCode: params.envelope.securityCode,
    compatibilityIssues: params.compatibilityIssues,
    reason: params.reason,
  };
}

export function syncWorldEntitiesFromRoster(
  sheets: readonly StoredCharacterSheet[],
  existingNpcs: readonly WorldNpcEntity[],
): WorldEntitiesState {
  const npcById = new Map<string, WorldNpcEntity>();
  const npcIdByName = new Map<string, string>();

  for (const npc of existingNpcs) {
    const cleanNpc: WorldNpcEntity = { ...npc, linkedCharacterIds: [] };
    npcById.set(cleanNpc.id, cleanNpc);
    npcIdByName.set(cleanNpc.name.trim().toLowerCase(), cleanNpc.id);
  }

  const relationships: WorldRelationship[] = [];
  const nowIso = new Date().toISOString();

  for (const sheet of sheets) {
    for (const link of sheet.data.links) {
      const targetId = resolveOrCreateNpcId(link, sheet.data, npcById, npcIdByName, nowIso);
      if (!targetId) continue;

      const npc = npcById.get(targetId);
      if (npc && !npc.linkedCharacterIds.includes(sheet.data.id)) {
        npc.linkedCharacterIds = [...npc.linkedCharacterIds, sheet.data.id];
      }

      relationships.push({
        id: `rel-${sheet.data.id}-${link.id}`,
        fromCharacterId: sheet.data.id,
        fromCharacterName: sheet.data.name,
        toNpcId: targetId,
        toEntityName: npc?.name ?? link.entityName.trim(),
        kind: link.relationKind,
        notes: link.notes.trim(),
      });
    }
  }

  return {
    npcs: [...npcById.values()].sort((a, b) => a.name.localeCompare(b.name)),
    relationships,
  };
}

function resolveOrCreateNpcId(
  link: CharacterNpcLink,
  sheet: CharacterSheetData,
  npcById: Map<string, WorldNpcEntity>,
  npcIdByName: Map<string, string>,
  nowIso: string,
): string | null {
  if (link.npcId && npcById.has(link.npcId)) {
    return link.npcId;
  }
  const normalizedName = link.entityName.trim().toLowerCase();
  if (!normalizedName) return null;

  const existingId = npcIdByName.get(normalizedName);
  if (existingId) {
    return existingId;
  }

  const newId = `npc-${normalizedName.replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).slice(2, 5)}`;
  npcById.set(newId, {
    id: newId,
    name: link.entityName.trim(),
    role: link.role.trim(),
    faction: link.faction.trim(),
    kingdom: link.kingdom.trim(),
    domain: link.domain.trim(),
    location: link.location.trim() || sheet.hometown,
    disposition: 'neutral',
    status: 'alive',
    traits: '',
    tags: [],
    linkedCharacterIds: [],
    notes: link.notes.trim(),
    gmSecrets: '',
    updatedAt: nowIso,
  });
  npcIdByName.set(normalizedName, newId);
  return newId;
}

export function getSheetLevel(sheet: CharacterSheetData): number {
  return sheet.vitals.level?.current ?? 1;
}

export function getSheetProficiencyBonus(sheet: CharacterSheetData): number {
  if (sheet.vitals.proficiencyBonus) {
    return sheet.vitals.proficiencyBonus.current;
  }
  const level = getSheetLevel(sheet);
  return Math.max(2, Math.floor((level - 1) / 4) + 2);
}
