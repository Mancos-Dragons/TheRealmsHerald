import { z } from 'zod';
import {
  WorldEntitiesStateSchema,
  createStarterCampaignNpcs,
} from '@core/characters/npcRegistry';
import { CharactersStateSchema } from '@core/characters/sheetIntegrity';
import { validateSafeImageUrl } from '@core/security/securityGuards';

export const CURRENT_SCHEMA_VERSION = 1 as const;

const SafeImageUrlSchema = z
  .string()
  .max(4_000_000)
  .transform((value) => {
    const trimmed = value.trim();
    if (!trimmed) return '';
    const validated = validateSafeImageUrl(trimmed);
    return validated ?? '';
  });

export const PaperTextureSchema = z.enum(['texture-clean', 'texture-gritty', 'texture-magic']);
export type PaperTexture = z.infer<typeof PaperTextureSchema>;

export const NewspaperFontSchema = z.enum(['font-royal', 'font-common', 'font-arcane']);
export type NewspaperFont = z.infer<typeof NewspaperFontSchema>;

export const CensorshipLevelSchema = z.enum(['none', 'low', 'medium', 'high', 'extreme']);
export type CensorshipLevel = z.infer<typeof CensorshipLevelSchema>;

export const NewspaperItemTypeSchema = z.enum(['news', 'ad', 'special']);
export const NewspaperSizeSchema = z.enum([
  'span-12',
  'span-8',
  'span-6',
  'span-4',
  'span-3',
  'banner',
]);
export const SpecialStyleSchema = z.enum(['style-wanted', 'style-decree', 'style-obituary']);

export const NewspaperItemSchema = z.object({
  id: z.string().min(1).max(128),
  type: NewspaperItemTypeSchema,
  title: z.string().max(300),
  body: z.string().max(20_000),
  size: NewspaperSizeSchema.default('span-6'),
  image: SafeImageUrlSchema.optional().default(''),
  specialStyle: SpecialStyleSchema.nullable().optional().default(null),
  extra: z.string().max(300).nullable().optional().default(null),
  sealIcon: z.string().max(64).nullable().optional().default(null),
  sealImage: SafeImageUrlSchema.nullable().optional().default(null),
});
export type NewspaperItem = z.infer<typeof NewspaperItemSchema>;

export const NewspaperConfigSchema = z.object({
  name: z.string().min(1).max(120).default('La Voz del Conejo'),
  subtitle: z.string().max(180).default('Edición Real Primaria'),
  price: z.string().max(60).default('2 Cobres'),
  texture: PaperTextureSchema.default('texture-clean'),
  fontTheme: NewspaperFontSchema.default('font-royal'),
  baseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default('1492-01-01'),
  currentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default('1492-01-08'),
  frequency: z.coerce.number().int().min(1).max(365).default(7),
  manualEdition: z.coerce.number().int().min(0).max(99999).default(0),
  censorship: CensorshipLevelSchema.default('none'),
});
export type NewspaperConfig = z.infer<typeof NewspaperConfigSchema>;

export const NewspaperStateSchema = z.object({
  config: NewspaperConfigSchema,
  itemsByPage: z.record(z.string().regex(/^\d+$/), z.array(NewspaperItemSchema)).default({ '1': [] }),
});
export type NewspaperState = z.infer<typeof NewspaperStateSchema>;

export const DocumentTypeSchema = z.enum(['decree', 'letter', 'contract']);
export const DocumentFontSchema = z.enum(['font-royal', 'font-script']);
export const SealEmblemSchema = z.enum(['crown', 'scroll', 'shield', 'flame', 'skull', 'feather']);

export const DocumentItemSchema = z.object({
  id: z.string().min(1).max(128),
  type: DocumentTypeSchema.default('decree'),
  title: z.string().max(240).default(''),
  body: z.string().max(20_000).default(''),
  signature: z.string().max(160).default(''),
  sealEmblem: SealEmblemSchema.default('crown'),
  customSealImage: SafeImageUrlSchema.default(''),
  texture: PaperTextureSchema.default('texture-clean'),
  customTextureImage: SafeImageUrlSchema.default(''),
  font: DocumentFontSchema.default('font-royal'),
  updatedAt: z.string(),
});
export type DocumentItem = z.infer<typeof DocumentItemSchema>;

export const DocumentsStateSchema = z.object({
  activeDocumentId: z.string().nullable().default(null),
  items: z.array(DocumentItemSchema).default([]),
});
export type DocumentsState = z.infer<typeof DocumentsStateSchema>;

export const FlyerFilterSchema = z.enum(['none', 'sepia', 'grayscale', 'blood']);
export type FlyerFilter = z.infer<typeof FlyerFilterSchema>;

export const FlyerElementSchema = z.object({
  id: z.string().min(1).max(128),
  type: z.enum(['text', 'image', 'stamp']),
  x: z.number().min(-200).max(1200),
  y: z.number().min(-200).max(1600),
  scale: z.number().min(0.2).max(5).default(1),
  rotation: z.number().min(-180).max(180).default(0),
  content: z.string().max(2000).optional(),
  src: SafeImageUrlSchema.optional(),
  stampKind: z.enum(['wax-seal', 'blood-splatter', 'mug-ring', 'wanted-tag']).optional(),
});
export type FlyerElement = z.infer<typeof FlyerElementSchema>;

export const FlyerItemSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  texture: PaperTextureSchema.default('texture-clean'),
  filter: FlyerFilterSchema.default('none'),
  elements: z.array(FlyerElementSchema).default([]),
  updatedAt: z.string(),
});
export type FlyerItem = z.infer<typeof FlyerItemSchema>;

export const FlyersStateSchema = z.object({
  activeFlyerId: z.string().nullable().default(null),
  items: z.array(FlyerItemSchema).default([]),
});
export type FlyersState = z.infer<typeof FlyersStateSchema>;

export const RumorVeracitySchema = z.enum(['true', 'half', 'false']);
export type RumorVeracity = z.infer<typeof RumorVeracitySchema>;

export const RumorCategorySchema = z.enum(['local', 'politics', 'arcane', 'treasure', 'crime']);
export type RumorCategory = z.infer<typeof RumorCategorySchema>;

export const RumorEntrySchema = z.object({
  id: z.string().min(1).max(128),
  town: z.string().max(120),
  npcName: z.string().max(120),
  npcRole: z.string().max(120),
  category: RumorCategorySchema.default('local'),
  veracity: RumorVeracitySchema.default('half'),
  rumorText: z.string().max(2000),
  dmNotes: z.string().max(2000),
  source: z.enum(['procedural', 'ai']).default('procedural'),
  createdAt: z.string(),
});
export type RumorEntry = z.infer<typeof RumorEntrySchema>;

export const RumorsStateSchema = z.object({
  history: z.array(RumorEntrySchema).max(200).default([]),
});
export type RumorsState = z.infer<typeof RumorsStateSchema>;

export const EditorialDraftSchema = z.object({
  id: z.string().min(1).max(128),
  sourceModule: z.string().min(1).max(64),
  suggestedType: NewspaperItemTypeSchema.default('news'),
  headline: z.string().min(1).max(240),
  body: z.string().max(4000),
  createdAt: z.string(),
});
export type EditorialDraft = z.infer<typeof EditorialDraftSchema>;

export const ActionLogEntrySchema = z.object({
  id: z.string().min(1).max(128),
  sourceModule: z.string().min(1).max(64),
  action: z.string().min(1).max(120),
  summary: z.string().max(500),
  impact: z.enum(['local', 'global']).default('local'),
  timestamp: z.string(),
});
export type ActionLogEntry = z.infer<typeof ActionLogEntrySchema>;

export const CalendarPresetSchema = z.enum(['gregorian', 'harptos', 'custom']);

export const CampaignSchema = z.object({
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(120),
  calendarPreset: CalendarPresetSchema.default('harptos'),
  startDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default('1492-01-01'),
  currentDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default('1492-01-08'),
  newspaper: NewspaperStateSchema,
  documents: DocumentsStateSchema,
  flyers: FlyersStateSchema,
  rumors: RumorsStateSchema,
  characters: CharactersStateSchema.default({ sheets: [], customTemplates: [] }),
  worldEntities: WorldEntitiesStateSchema.default({ npcs: [], relationships: [] }),
  editorialInbox: z.array(EditorialDraftSchema).max(100).default([]),
  actionLog: z.array(ActionLogEntrySchema).max(500).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Campaign = z.infer<typeof CampaignSchema>;

export const LegacyNewspaperExportSchema = z.object({
  meta: z
    .object({
      version: z.string().optional(),
      app: z.string().optional(),
    })
    .optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  items: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))).optional(),
});

export function createDefaultDocument(nowIso: string = new Date().toISOString()): DocumentItem {
  return {
    id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type: 'decree',
    title: 'Edicto de la Corona',
    body: 'Por orden del Consejo de la Ciudad, se convoca a todos los aventureros libres a presentarse en la Plaza Mayor al alba.',
    signature: 'Lord Comandante de la Guardia',
    sealEmblem: 'crown',
    customSealImage: '',
    texture: 'texture-clean',
    customTextureImage: '',
    font: 'font-royal',
    updatedAt: nowIso,
  };
}

export function createDefaultFlyer(nowIso: string = new Date().toISOString()): FlyerItem {
  return {
    id: `flyer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: 'Cartel de Taberna',
    texture: 'texture-gritty',
    filter: 'none',
    elements: [
      {
        id: 'flyer-el-initial-title',
        type: 'text',
        x: 70,
        y: 80,
        scale: 1.5,
        rotation: -1,
        content: 'SE BUSCAN ESCOLTAS\nCaravana hacia Vado Verde\n50 Monedas de Oro',
      },
    ],
    updatedAt: nowIso,
  };
}

export function createDefaultCampaign(name: string = 'Crónica de Vado Verde'): Campaign {
  const nowIso = new Date().toISOString();
  const initialDoc = createDefaultDocument(nowIso);
  const initialFlyer = createDefaultFlyer(nowIso);

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: `camp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    calendarPreset: 'harptos',
    startDateIso: '1492-01-01',
    currentDateIso: '1492-01-08',
    newspaper: {
      config: {
        name: 'La Voz del Conejo',
        subtitle: 'Edición Real Primaria',
        price: '2 Cobres',
        texture: 'texture-clean',
        fontTheme: 'font-royal',
        baseDate: '1492-01-01',
        currentDate: '1492-01-08',
        frequency: 7,
        manualEdition: 0,
        censorship: 'none',
      },
      itemsByPage: {
        '1': [
          {
            id: 'news-welcome-1',
            type: 'news',
            title: 'Extrañas luces sobre las ruinas del norte',
            body: 'Comerciantes llegados al amanecer aseguran haber observado *destellos esmeralda* sobre la antigua torre de vigía. La guardia local pide calma mientras busca voluntarios para explorar el perímetro.',
            size: 'span-8',
            image: '',
            specialStyle: null,
            extra: null,
            sealIcon: null,
            sealImage: null,
          },
          {
            id: 'news-welcome-ad',
            type: 'ad',
            title: 'Posada El Jabalí Dormido',
            body: 'Estofado caliente, cerveza de cebada y camas sin pulgas por 3 cobres la noche.',
            size: 'span-4',
            image: '',
            specialStyle: null,
            extra: null,
            sealIcon: null,
            sealImage: null,
          },
        ],
      },
    },
    documents: {
      activeDocumentId: initialDoc.id,
      items: [initialDoc],
    },
    flyers: {
      activeFlyerId: initialFlyer.id,
      items: [initialFlyer],
    },
    rumors: {
      history: [],
    },
    characters: {
      sheets: [],
      customTemplates: [],
    },
    worldEntities: {
      npcs: createStarterCampaignNpcs(nowIso),
      relationships: [],
    },
    editorialInbox: [],
    actionLog: [
      {
        id: `log-${Date.now()}`,
        sourceModule: 'core',
        action: 'campaign.created',
        summary: `Campaña "${name}" inicializada en modo Local-First.`,
        impact: 'global',
        timestamp: nowIso,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}
