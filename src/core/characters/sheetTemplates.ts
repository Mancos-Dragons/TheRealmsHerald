import { z } from 'zod';

export const AttributeModifierModeSchema = z.enum(['d20', 'raw']);
export type AttributeModifierMode = z.infer<typeof AttributeModifierModeSchema>;

export const ProficiencyCategorySchema = z.enum(['save', 'skill', 'other']);
export type ProficiencyCategory = z.infer<typeof ProficiencyCategorySchema>;

export const ProficiencyRankModeSchema = z.enum(['boolean', 'dnd5e', 'pf2e', 'numeric']);
export type ProficiencyRankMode = z.infer<typeof ProficiencyRankModeSchema>;

export const ProficiencyRankSchema = z.enum([
  'none',
  'proficient',
  'expertise',
  'trained',
  'expert',
  'master',
  'legendary',
]);
export type ProficiencyRank = z.infer<typeof ProficiencyRankSchema>;

export const AttributeDefinitionSchema = z.object({
  key: z.string().min(1).max(40),
  label: z.string().min(1).max(60),
  abbr: z.string().min(1).max(10),
  defaultValue: z.coerce.number().int().min(-50).max(999).default(10),
  min: z.coerce.number().int().min(-50).max(999).default(1),
  max: z.coerce.number().int().min(1).max(999).default(30),
  modifierMode: AttributeModifierModeSchema.default('d20'),
});
export type AttributeDefinition = z.infer<typeof AttributeDefinitionSchema>;

export const VitalDefinitionSchema = z.object({
  key: z.string().min(1).max(40),
  label: z.string().min(1).max(60),
  unit: z.string().max(20).default(''),
  defaultValue: z.coerce.number().int().min(-999).max(99999).default(10),
  isPool: z.boolean().default(false),
});
export type VitalDefinition = z.infer<typeof VitalDefinitionSchema>;

export const ProficiencyDefinitionSchema = z.object({
  key: z.string().min(1).max(48),
  label: z.string().min(1).max(80),
  linkedAttributeKey: z.string().max(40).default(''),
  category: ProficiencyCategorySchema.default('skill'),
  rankMode: ProficiencyRankModeSchema.default('dnd5e'),
});
export type ProficiencyDefinition = z.infer<typeof ProficiencyDefinitionSchema>;

export const CustomFieldDefinitionSchema = z.object({
  key: z.string().min(1).max(48),
  label: z.string().min(1).max(80),
  placeholder: z.string().max(120).default(''),
});
export type CustomFieldDefinition = z.infer<typeof CustomFieldDefinitionSchema>;

export const SheetTemplateSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(2).max(80),
  version: z.coerce.number().int().min(1).max(999).default(1),
  isBuiltIn: z.boolean().default(false),
  description: z.string().max(300).default(''),
  attributes: z.array(AttributeDefinitionSchema).min(1).max(20),
  vitals: z.array(VitalDefinitionSchema).min(1).max(20),
  proficiencies: z.array(ProficiencyDefinitionSchema).max(60).default([]),
  customFields: z.array(CustomFieldDefinitionSchema).max(20).default([]),
});
export type SheetTemplate = z.infer<typeof SheetTemplateSchema>;

export const VitalValueSchema = z.object({
  current: z.coerce.number().int().min(-9999).max(99999).default(0),
  max: z.coerce.number().int().min(-9999).max(99999).optional(),
});
export type VitalValue = z.infer<typeof VitalValueSchema>;

export const ProficiencyStateSchema = z.object({
  rank: ProficiencyRankSchema.default('none'),
  numericValue: z.coerce.number().int().min(-100).max(999).optional(),
  bonusOverride: z.coerce.number().int().min(-100).max(100).optional(),
});
export type ProficiencyState = z.infer<typeof ProficiencyStateSchema>;

export const BUILT_IN_SHEET_TEMPLATES: readonly SheetTemplate[] = [
  {
    id: 'dnd5e',
    name: 'D&D 5ª Edición',
    version: 1,
    isBuiltIn: true,
    description: 'Ficha completa de Dungeons & Dragons 5e con atributos, salvaciones y 18 habilidades.',
    attributes: [
      { key: 'str', label: 'Fuerza', abbr: 'FUE', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
      { key: 'dex', label: 'Destreza', abbr: 'DES', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
      { key: 'con', label: 'Constitución', abbr: 'CON', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
      { key: 'int', label: 'Inteligencia', abbr: 'INT', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
      { key: 'wis', label: 'Sabiduría', abbr: 'SAB', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
      { key: 'cha', label: 'Carisma', abbr: 'CAR', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
    ],
    vitals: [
      { key: 'level', label: 'Nivel', unit: '', defaultValue: 1, isPool: false },
      { key: 'proficiencyBonus', label: 'Bon. Competencia', unit: '+', defaultValue: 2, isPool: false },
      { key: 'armorClass', label: 'Clase de Armadura', unit: 'CA', defaultValue: 12, isPool: false },
      { key: 'hp', label: 'Puntos de Golpe', unit: 'PG', defaultValue: 10, isPool: true },
      { key: 'tempHp', label: 'PG Temporales', unit: 'PG', defaultValue: 0, isPool: false },
      { key: 'initiative', label: 'Iniciativa', unit: '', defaultValue: 0, isPool: false },
      { key: 'speed', label: 'Velocidad', unit: 'pies', defaultValue: 30, isPool: false },
    ],
    proficiencies: [
      { key: 'save_str', label: 'Salvación Fuerza', linkedAttributeKey: 'str', category: 'save', rankMode: 'boolean' },
      { key: 'save_dex', label: 'Salvación Destreza', linkedAttributeKey: 'dex', category: 'save', rankMode: 'boolean' },
      { key: 'save_con', label: 'Salvación Constitución', linkedAttributeKey: 'con', category: 'save', rankMode: 'boolean' },
      { key: 'save_int', label: 'Salvación Inteligencia', linkedAttributeKey: 'int', category: 'save', rankMode: 'boolean' },
      { key: 'save_wis', label: 'Salvación Sabiduría', linkedAttributeKey: 'wis', category: 'save', rankMode: 'boolean' },
      { key: 'save_cha', label: 'Salvación Carisma', linkedAttributeKey: 'cha', category: 'save', rankMode: 'boolean' },
      { key: 'acrobatics', label: 'Acrobacias', linkedAttributeKey: 'dex', category: 'skill', rankMode: 'dnd5e' },
      { key: 'athletics', label: 'Atletismo', linkedAttributeKey: 'str', category: 'skill', rankMode: 'dnd5e' },
      { key: 'arcana', label: 'C. Arcano', linkedAttributeKey: 'int', category: 'skill', rankMode: 'dnd5e' },
      { key: 'deception', label: 'Engaño', linkedAttributeKey: 'cha', category: 'skill', rankMode: 'dnd5e' },
      { key: 'history', label: 'Historia', linkedAttributeKey: 'int', category: 'skill', rankMode: 'dnd5e' },
      { key: 'performance', label: 'Interpretación', linkedAttributeKey: 'cha', category: 'skill', rankMode: 'dnd5e' },
      { key: 'intimidation', label: 'Intimidación', linkedAttributeKey: 'cha', category: 'skill', rankMode: 'dnd5e' },
      { key: 'investigation', label: 'Investigación', linkedAttributeKey: 'int', category: 'skill', rankMode: 'dnd5e' },
      { key: 'sleight_of_hand', label: 'Juego de Manos', linkedAttributeKey: 'dex', category: 'skill', rankMode: 'dnd5e' },
      { key: 'medicine', label: 'Medicina', linkedAttributeKey: 'wis', category: 'skill', rankMode: 'dnd5e' },
      { key: 'nature', label: 'Naturaleza', linkedAttributeKey: 'int', category: 'skill', rankMode: 'dnd5e' },
      { key: 'perception', label: 'Percepción', linkedAttributeKey: 'wis', category: 'skill', rankMode: 'dnd5e' },
      { key: 'insight', label: 'Perspicacia', linkedAttributeKey: 'wis', category: 'skill', rankMode: 'dnd5e' },
      { key: 'persuasion', label: 'Persuasión', linkedAttributeKey: 'cha', category: 'skill', rankMode: 'dnd5e' },
      { key: 'religion', label: 'Religión', linkedAttributeKey: 'int', category: 'skill', rankMode: 'dnd5e' },
      { key: 'stealth', label: 'Sigilo', linkedAttributeKey: 'dex', category: 'skill', rankMode: 'dnd5e' },
      { key: 'survival', label: 'Supervivencia', linkedAttributeKey: 'wis', category: 'skill', rankMode: 'dnd5e' },
      { key: 'animal_handling', label: 'Trato con Animales', linkedAttributeKey: 'wis', category: 'skill', rankMode: 'dnd5e' },
    ],
    customFields: [
      { key: 'background', label: 'Trasfondo', placeholder: 'Ej: Soldado, Acólito, Forastero' },
      { key: 'alignment', label: 'Alineamiento', placeholder: 'Ej: Neutral Bueno' },
      { key: 'languages', label: 'Idiomas', placeholder: 'Común, Élfico, Enano' },
      { key: 'toolProficiencies', label: 'Armas, Armaduras y Herramientas', placeholder: 'Armaduras ligeras, herramientas de ladrón' },
    ],
  },
  {
    id: 'pf2e',
    name: 'Pathfinder 2ª Edición',
    version: 1,
    isBuiltIn: true,
    description: 'Ficha de Pathfinder 2e con rangos de competencia TEML (Entrenado/Experto/Maestro/Legendario).',
    attributes: [
      { key: 'str', label: 'Fuerza', abbr: 'FUE', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
      { key: 'dex', label: 'Destreza', abbr: 'DES', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
      { key: 'con', label: 'Constitución', abbr: 'CON', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
      { key: 'int', label: 'Inteligencia', abbr: 'INT', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
      { key: 'wis', label: 'Sabiduría', abbr: 'SAB', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
      { key: 'cha', label: 'Carisma', abbr: 'CAR', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
    ],
    vitals: [
      { key: 'level', label: 'Nivel', unit: '', defaultValue: 1, isPool: false },
      { key: 'armorClass', label: 'Clase de Armadura', unit: 'CA', defaultValue: 14, isPool: false },
      { key: 'hp', label: 'Puntos de Golpe', unit: 'PG', defaultValue: 16, isPool: true },
      { key: 'speed', label: 'Velocidad', unit: 'pies', defaultValue: 25, isPool: false },
      { key: 'heroPoints', label: 'Puntos de Héroe', unit: '', defaultValue: 1, isPool: false },
    ],
    proficiencies: [
      { key: 'save_fort', label: 'Fortaleza', linkedAttributeKey: 'con', category: 'save', rankMode: 'pf2e' },
      { key: 'save_ref', label: 'Reflejos', linkedAttributeKey: 'dex', category: 'save', rankMode: 'pf2e' },
      { key: 'save_will', label: 'Voluntad', linkedAttributeKey: 'wis', category: 'save', rankMode: 'pf2e' },
      { key: 'perception', label: 'Percepción', linkedAttributeKey: 'wis', category: 'skill', rankMode: 'pf2e' },
      { key: 'acrobatics', label: 'Acrobacias', linkedAttributeKey: 'dex', category: 'skill', rankMode: 'pf2e' },
      { key: 'arcana', label: 'Arcano', linkedAttributeKey: 'int', category: 'skill', rankMode: 'pf2e' },
      { key: 'athletics', label: 'Atletismo', linkedAttributeKey: 'str', category: 'skill', rankMode: 'pf2e' },
      { key: 'crafting', label: 'Artesanía', linkedAttributeKey: 'int', category: 'skill', rankMode: 'pf2e' },
      { key: 'deception', label: 'Engaño', linkedAttributeKey: 'cha', category: 'skill', rankMode: 'pf2e' },
      { key: 'diplomacy', label: 'Diplomacia', linkedAttributeKey: 'cha', category: 'skill', rankMode: 'pf2e' },
      { key: 'intimidation', label: 'Intimidación', linkedAttributeKey: 'cha', category: 'skill', rankMode: 'pf2e' },
      { key: 'medicine', label: 'Medicina', linkedAttributeKey: 'wis', category: 'skill', rankMode: 'pf2e' },
      { key: 'nature', label: 'Naturaleza', linkedAttributeKey: 'wis', category: 'skill', rankMode: 'pf2e' },
      { key: 'occultism', label: 'Ocultismo', linkedAttributeKey: 'int', category: 'skill', rankMode: 'pf2e' },
      { key: 'religion', label: 'Religión', linkedAttributeKey: 'wis', category: 'skill', rankMode: 'pf2e' },
      { key: 'society', label: 'Sociedad', linkedAttributeKey: 'int', category: 'skill', rankMode: 'pf2e' },
      { key: 'stealth', label: 'Sigilo', linkedAttributeKey: 'dex', category: 'skill', rankMode: 'pf2e' },
      { key: 'survival', label: 'Supervivencia', linkedAttributeKey: 'wis', category: 'skill', rankMode: 'pf2e' },
      { key: 'thievery', label: 'Latrocinio', linkedAttributeKey: 'dex', category: 'skill', rankMode: 'pf2e' },
    ],
    customFields: [
      { key: 'background', label: 'Bagaje', placeholder: 'Ej: Explorador, Erudito' },
      { key: 'deity', label: 'Deidad / Filosofía', placeholder: 'Ej: Desna, Sarenrae' },
      { key: 'languages', label: 'Idiomas', placeholder: 'Común, Dracónico' },
      { key: 'senses', label: 'Sentidos', placeholder: 'Visión en la penumbra' },
    ],
  },
  {
    id: 'narrative',
    name: 'Sistema Narrativo Universal',
    version: 1,
    isBuiltIn: true,
    description: 'Plantilla ágil para sistemas ligeros, Fate, PbtA o campañas caseras.',
    attributes: [
      { key: 'physique', label: 'Físico', abbr: 'FIS', defaultValue: 2, min: -5, max: 20, modifierMode: 'raw' },
      { key: 'agility', label: 'Agilidad', abbr: 'AGI', defaultValue: 2, min: -5, max: 20, modifierMode: 'raw' },
      { key: 'mind', label: 'Mente', abbr: 'MEN', defaultValue: 2, min: -5, max: 20, modifierMode: 'raw' },
      { key: 'presence', label: 'Presencia', abbr: 'PRE', defaultValue: 2, min: -5, max: 20, modifierMode: 'raw' },
    ],
    vitals: [
      { key: 'level', label: 'Rango / Nivel', unit: '', defaultValue: 1, isPool: false },
      { key: 'hp', label: 'Vitalidad', unit: 'PV', defaultValue: 10, isPool: true },
      { key: 'stress', label: 'Estrés / Voluntad', unit: '', defaultValue: 6, isPool: true },
      { key: 'armorClass', label: 'Defensa', unit: '', defaultValue: 10, isPool: false },
    ],
    proficiencies: [
      { key: 'combat', label: 'Combate', linkedAttributeKey: 'physique', category: 'skill', rankMode: 'numeric' },
      { key: 'stealth', label: 'Sigilo', linkedAttributeKey: 'agility', category: 'skill', rankMode: 'numeric' },
      { key: 'investigation', label: 'Investigación', linkedAttributeKey: 'mind', category: 'skill', rankMode: 'numeric' },
      { key: 'persuasion', label: 'Persuasión', linkedAttributeKey: 'presence', category: 'skill', rankMode: 'numeric' },
      { key: 'survival', label: 'Supervivencia', linkedAttributeKey: 'physique', category: 'skill', rankMode: 'numeric' },
    ],
    customFields: [
      { key: 'archetype', label: 'Arquetipo / Concepto', placeholder: 'Ej: Contrabandista de buen corazón' },
      { key: 'flaw', label: 'Complicación / Defecto', placeholder: 'Ej: Nunca rechaza una apuesta' },
    ],
  },
];

export function slugifyTemplateName(rawName: string): string {
  const normalized = rawName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.slice(0, 48) || 'sistema';
}

export function getAllSheetTemplates(
  customTemplates: readonly SheetTemplate[] = [],
): readonly SheetTemplate[] {
  return [...BUILT_IN_SHEET_TEMPLATES, ...customTemplates];
}

export function findSheetTemplate(
  templateId: string,
  customTemplates: readonly SheetTemplate[] = [],
): SheetTemplate | null {
  return getAllSheetTemplates(customTemplates).find((tpl) => tpl.id === templateId) ?? null;
}

export function createCustomSheetTemplate(input: {
  readonly name: string;
  readonly description?: string;
  readonly attributes: readonly AttributeDefinition[];
  readonly vitals: readonly VitalDefinition[];
  readonly proficiencies?: readonly ProficiencyDefinition[];
  readonly customFields?: readonly CustomFieldDefinition[];
  readonly existingTemplates?: readonly SheetTemplate[];
}): SheetTemplate {
  const trimmedName = input.name.trim();
  if (trimmedName.length < 2) {
    throw new Error('Debes bautizar la plantilla personalizada con al menos 2 caracteres.');
  }

  const allExisting = getAllSheetTemplates(input.existingTemplates ?? []);
  const nameConflict = allExisting.some(
    (tpl) => tpl.name.trim().toLowerCase() === trimmedName.toLowerCase(),
  );
  if (nameConflict) {
    throw new Error(`Ya existe una plantilla llamada "${trimmedName}". Elige un nombre único.`);
  }

  const baseId = `custom-${slugifyTemplateName(trimmedName)}`;
  const idTaken = allExisting.some((tpl) => tpl.id === baseId);
  const id = idTaken ? `${baseId}-${Math.random().toString(36).slice(2, 6)}` : baseId;

  return SheetTemplateSchema.parse({
    id,
    name: trimmedName,
    version: 1,
    isBuiltIn: false,
    description: input.description?.trim() ?? '',
    attributes: [...input.attributes],
    vitals: [...input.vitals],
    proficiencies: [...(input.proficiencies ?? [])],
    customFields: [...(input.customFields ?? [])],
  });
}

export function calculateAttributeModifier(score: number, mode: AttributeModifierMode): number {
  if (mode === 'raw') {
    return score;
  }
  return Math.floor((score - 10) / 2);
}

export function formatSignedModifier(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

const PF2E_RANK_BONUS: Record<ProficiencyRank, number> = {
  none: 0,
  proficient: 2,
  expertise: 4,
  trained: 2,
  expert: 4,
  master: 6,
  legendary: 8,
};

const DND5E_RANK_MULTIPLIER: Record<ProficiencyRank, number> = {
  none: 0,
  proficient: 1,
  expertise: 2,
  trained: 1,
  expert: 2,
  master: 2,
  legendary: 2,
};

function resolveLinkedAttributeModifier(
  linkedAttributeKey: string,
  attributes: Readonly<Record<string, number>>,
  template: SheetTemplate,
): number {
  const attrDef = template.attributes.find((attr) => attr.key === linkedAttributeKey);
  if (!attrDef) {
    return 0;
  }
  const score = attributes[attrDef.key] ?? attrDef.defaultValue;
  return calculateAttributeModifier(score, attrDef.modifierMode);
}

function computeProficiencyRankBonus(
  rankMode: ProficiencyRankMode,
  state: ProficiencyState | undefined,
  proficiencyBonus: number,
  level: number,
): number {
  if (rankMode === 'numeric') {
    return state?.numericValue ?? 0;
  }
  const rank = state?.rank ?? 'none';
  if (rankMode === 'pf2e') {
    const rankBonus = PF2E_RANK_BONUS[rank];
    return rankBonus > 0 ? rankBonus + level : 0;
  }
  return proficiencyBonus * DND5E_RANK_MULTIPLIER[rank];
}

export function calculateProficiencyTotal(params: {
  readonly definition: ProficiencyDefinition;
  readonly state: ProficiencyState | undefined;
  readonly attributes: Readonly<Record<string, number>>;
  readonly template: SheetTemplate;
  readonly proficiencyBonus: number;
  readonly level: number;
}): number {
  const baseMod = resolveLinkedAttributeModifier(
    params.definition.linkedAttributeKey,
    params.attributes,
    params.template,
  );
  const rankBonus = computeProficiencyRankBonus(
    params.definition.rankMode,
    params.state,
    params.proficiencyBonus,
    params.level,
  );
  return baseMod + rankBonus + (params.state?.bonusOverride ?? 0);
}

export function buildDefaultValuesForTemplate(template: SheetTemplate): {
  attributes: Record<string, number>;
  vitals: Record<string, VitalValue>;
  proficiencies: Record<string, ProficiencyState>;
  customFields: Record<string, string>;
} {
  const attributes: Record<string, number> = {};
  for (const attr of template.attributes) {
    attributes[attr.key] = attr.defaultValue;
  }

  const vitals: Record<string, VitalValue> = {};
  for (const vital of template.vitals) {
    vitals[vital.key] = vital.isPool
      ? { current: vital.defaultValue, max: vital.defaultValue }
      : { current: vital.defaultValue };
  }

  const proficiencies: Record<string, ProficiencyState> = {};
  for (const prof of template.proficiencies) {
    proficiencies[prof.key] =
      prof.rankMode === 'numeric' ? { rank: 'none', numericValue: 0 } : { rank: 'none' };
  }

  const customFields: Record<string, string> = {};
  for (const field of template.customFields) {
    customFields[field.key] = '';
  }

  return { attributes, vitals, proficiencies, customFields };
}
