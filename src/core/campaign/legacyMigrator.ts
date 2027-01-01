import { ValidationError } from '@core/errors/DomainError';
import { parseSafeJson, validateSafeImageUrl } from '@core/security/securityGuards';
import {
  CampaignSchema,
  createDefaultCampaign,
  createDefaultDocument,
  LegacyNewspaperExportSchema,
  NewspaperConfigSchema,
  NewspaperItemSchema,
  PaperTextureSchema,
  DocumentFontSchema,
  DocumentTypeSchema,
  type Campaign,
  type NewspaperItem,
  type NewspaperState,
} from '@core/campaign/schemas';

const LEGACY_NEWSPAPER_KEY = 'trh_newspaper_data';
const LEGACY_DOCUMENTS_KEY = 'trh_documents_data';
const LEGACY_AI_CONFIG_KEY = 'ai_config';

export interface LegacyMigrationReport {
  readonly migratedCampaign: Campaign | null;
  readonly removedLegacyApiKey: boolean;
}

function readString(raw: Record<string, unknown>, key: string, fallback: string = ''): string {
  const val = raw[key];
  return typeof val === 'string' ? val : fallback;
}

function readSafeUrl(raw: Record<string, unknown>, key: string): string {
  const rawUrl = readString(raw, key);
  return rawUrl ? (validateSafeImageUrl(rawUrl) ?? '') : '';
}

function parseSpecialStyle(value: unknown): NewspaperItem['specialStyle'] {
  if (value === 'style-wanted' || value === 'style-decree' || value === 'style-obituary') {
    return value;
  }
  return null;
}

function mapLegacyNewspaperItem(
  raw: Record<string, unknown>,
  fallbackIndex: number,
): NewspaperItem | null {
  const idValue = readString(raw, 'id').trim() || `legacy-${Date.now()}-${fallbackIndex}`;
  const rawType = raw.type === 'ad' || raw.type === 'special' ? raw.type : 'news';
  const sealImg = readSafeUrl(raw, 'decreeImg');

  const parsed = NewspaperItemSchema.safeParse({
    id: idValue,
    type: rawType,
    title: readString(raw, 'title'),
    body: readString(raw, 'body'),
    size: readString(raw, 'size', 'span-6'),
    image: readSafeUrl(raw, 'image'),
    specialStyle: parseSpecialStyle(raw.specialStyle),
    extra: readString(raw, 'extra') || null,
    sealIcon: readString(raw, 'decreeIcon') || null,
    sealImage: sealImg || null,
  });

  return parsed.success ? parsed.data : null;
}

export function normalizeLegacyNewspaperPayload(rawObject: unknown): NewspaperState {
  const parsedWrapper = LegacyNewspaperExportSchema.safeParse(rawObject);
  if (!parsedWrapper.success) {
    throw new ValidationError('El archivo de periódico no tiene una estructura reconocible.');
  }

  const safeConfig = NewspaperConfigSchema.safeParse(parsedWrapper.data.config ?? {});
  const config = safeConfig.success ? safeConfig.data : NewspaperConfigSchema.parse({});
  const itemsByPage = extractLegacyPages(parsedWrapper.data.items ?? {});

  return { config, itemsByPage };
}

function extractLegacyPages(
  rawPages: Record<string, Record<string, unknown>[]>,
): Record<string, NewspaperItem[]> {
  const itemsByPage: Record<string, NewspaperItem[]> = {};
  for (const [pageKey, rawItems] of Object.entries(rawPages)) {
    if (!/^\d+$/.test(pageKey)) {
      continue;
    }
    itemsByPage[pageKey] = rawItems
      .map((entry, idx) => mapLegacyNewspaperItem(entry, idx))
      .filter((item): item is NewspaperItem => item !== null);
  }
  if (Object.keys(itemsByPage).length === 0) {
    itemsByPage['1'] = [];
  }
  return itemsByPage;
}

export function parseImportedNewspaperJson(rawJson: string): NewspaperState {
  const parsed = parseSafeJson(rawJson);
  return normalizeLegacyNewspaperPayload(parsed);
}

export function parseImportedCampaignJson(rawJson: string): Campaign {
  const parsed = parseSafeJson(rawJson);
  const result = CampaignSchema.safeParse(parsed);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    const detail = firstIssue ? `${firstIssue.path.join('.')}: ${firstIssue.message}` : undefined;
    throw new ValidationError('El archivo de campaña no cumple el esquema v1 válido.', detail);
  }
  return result.data;
}

export function migrateFromLegacyLocalStorage(storage: Storage): LegacyMigrationReport {
  let removedLegacyApiKey = false;
  if (storage.getItem(LEGACY_AI_CONFIG_KEY) !== null) {
    storage.removeItem(LEGACY_AI_CONFIG_KEY);
    removedLegacyApiKey = true;
  }

  const rawNews = storage.getItem(LEGACY_NEWSPAPER_KEY);
  const rawDocs = storage.getItem(LEGACY_DOCUMENTS_KEY);
  if (!rawNews && !rawDocs) {
    return { migratedCampaign: null, removedLegacyApiKey };
  }

  const campaign = createDefaultCampaign('Campaña Migrada (v0)');
  if (rawNews) {
    try {
      campaign.newspaper = parseImportedNewspaperJson(rawNews);
    } catch {
      // Preserve defaults if legacy newspaper JSON was corrupted.
    }
  }
  if (rawDocs) {
    applyLegacyDocuments(campaign, rawDocs);
  }

  return { migratedCampaign: campaign, removedLegacyApiKey };
}

function applyLegacyDocuments(campaign: Campaign, rawDocs: string): void {
  try {
    const parsed = parseSafeJson(rawDocs) as { config?: Record<string, unknown> };
    const cfg = parsed.config;
    if (!cfg) {
      return;
    }
    const baseDoc = createDefaultDocument();
    const typeRes = DocumentTypeSchema.safeParse(cfg.type);
    const fontRes = DocumentFontSchema.safeParse(cfg.font);
    const texRes = PaperTextureSchema.safeParse(cfg.texture);

    const migratedDoc = {
      ...baseDoc,
      type: typeRes.success ? typeRes.data : 'decree',
      title: readString(cfg, 'title', baseDoc.title),
      body: readString(cfg, 'body', baseDoc.body),
      signature: readString(cfg, 'signature', baseDoc.signature),
      font: fontRes.success ? fontRes.data : 'font-royal',
      texture: texRes.success ? texRes.data : 'texture-clean',
      customSealImage: readSafeUrl(cfg, 'customSeal'),
      customTextureImage: readSafeUrl(cfg, 'customTexture'),
    };

    campaign.documents = {
      activeDocumentId: migratedDoc.id,
      items: [migratedDoc],
    };
  } catch {
    // Ignore corrupted legacy document payload safely.
  }
}
