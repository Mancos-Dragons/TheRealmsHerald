import { advanceIsoDate } from '@core/calendar/DateSystem';
import {
  CampaignSchema,
  createDefaultCampaign,
  type ActionLogEntry,
  type Campaign,
  type EditorialDraft,
} from '@core/campaign/schemas';
import { migrateFromLegacyLocalStorage, parseImportedCampaignJson } from '@core/campaign/legacyMigrator';
import { ValidationError } from '@core/errors/DomainError';
import { eventBus, type TypedEventBus } from '@core/events/EventBus';
import type { StorageAdapter } from '@core/storage/StorageAdapter';

const ACTIVE_CAMPAIGN_META_KEY = 'active_campaign_id';
const LEGACY_MIGRATED_META_KEY = 'legacy_v0_migrated';

export interface BootstrapResult {
  readonly campaigns: Campaign[];
  readonly activeCampaign: Campaign;
  readonly migratedFromLegacy: boolean;
  readonly removedLegacyApiKey: boolean;
}

export class CampaignService {
  private readonly storage: StorageAdapter;
  private readonly bus: TypedEventBus;

  public constructor(storage: StorageAdapter, bus: TypedEventBus = eventBus) {
    this.storage = storage;
    this.bus = bus;
  }

  public async bootstrap(legacyStorage?: Storage): Promise<BootstrapResult> {
    let campaigns = await this.storage.listCampaigns();
    let migratedFromLegacy = false;
    let removedLegacyApiKey = false;

    const alreadyMigrated = await this.storage.getMeta(LEGACY_MIGRATED_META_KEY);
    if (!alreadyMigrated && legacyStorage) {
      const report = migrateFromLegacyLocalStorage(legacyStorage);
      removedLegacyApiKey = report.removedLegacyApiKey;
      if (report.migratedCampaign) {
        await this.storage.saveCampaign(report.migratedCampaign);
        migratedFromLegacy = true;
        campaigns = await this.storage.listCampaigns();
      }
      await this.storage.setMeta(LEGACY_MIGRATED_META_KEY, new Date().toISOString());
    }

    if (campaigns.length === 0) {
      const initial = createDefaultCampaign();
      await this.storage.saveCampaign(initial);
      await this.storage.setMeta(ACTIVE_CAMPAIGN_META_KEY, initial.id);
      return {
        campaigns: [initial],
        activeCampaign: initial,
        migratedFromLegacy,
        removedLegacyApiKey,
      };
    }

    const activeId = await this.storage.getMeta(ACTIVE_CAMPAIGN_META_KEY);
    const activeCampaign = campaigns.find((c) => c.id === activeId) ?? campaigns[0];
    if (!activeCampaign) {
      throw new ValidationError('No se pudo determinar la campaña activa.');
    }
    await this.storage.setMeta(ACTIVE_CAMPAIGN_META_KEY, activeCampaign.id);

    return {
      campaigns,
      activeCampaign,
      migratedFromLegacy,
      removedLegacyApiKey,
    };
  }

  public async createCampaign(name: string): Promise<Campaign> {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new ValidationError('El nombre de la campaña no puede estar vacío.');
    }
    const created = createDefaultCampaign(trimmed);
    await this.storage.saveCampaign(created);
    await this.storage.setMeta(ACTIVE_CAMPAIGN_META_KEY, created.id);
    this.bus.emit('campaign.switched', { campaignId: created.id });
    return created;
  }

  public async switchCampaign(campaignId: string): Promise<Campaign> {
    const target = await this.storage.getCampaign(campaignId);
    if (!target) {
      throw new ValidationError('La campaña solicitada no existe.');
    }
    await this.storage.setMeta(ACTIVE_CAMPAIGN_META_KEY, target.id);
    this.bus.emit('campaign.switched', { campaignId: target.id });
    return target;
  }

  public async saveCampaign(campaign: Campaign, sourceModule: string): Promise<Campaign> {
    const updated: Campaign = CampaignSchema.parse({
      ...campaign,
      updatedAt: new Date().toISOString(),
    });
    await this.storage.saveCampaign(updated);
    this.bus.emit('campaign.saved', { campaignId: updated.id, sourceModule });
    return updated;
  }

  public async deleteCampaign(campaignId: string): Promise<Campaign[]> {
    const all = await this.storage.listCampaigns();
    if (all.length <= 1) {
      throw new ValidationError('Debe existir al menos una campaña activa.');
    }
    await this.storage.deleteCampaign(campaignId);
    return this.storage.listCampaigns();
  }

  public async advanceDate(campaign: Campaign, deltaDays: number): Promise<Campaign> {
    const previousIso = campaign.currentDateIso;
    const currentIso = advanceIsoDate(previousIso, deltaDays);
    const logEntry: ActionLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sourceModule: 'timeline',
      action: 'timeline.date.advanced',
      summary: `El calendario avanzó ${deltaDays} días (${previousIso} -> ${currentIso}).`,
      impact: 'global',
      timestamp: new Date().toISOString(),
    };

    const next: Campaign = {
      ...campaign,
      currentDateIso: currentIso,
      newspaper: {
        ...campaign.newspaper,
        config: {
          ...campaign.newspaper.config,
          currentDate: currentIso,
        },
      },
      actionLog: [logEntry, ...campaign.actionLog].slice(0, 500),
    };

    const saved = await this.saveCampaign(next, 'timeline');
    this.bus.emit('timeline.date.advanced', {
      campaignId: saved.id,
      previousIso,
      currentIso,
      deltaDays,
    });
    return saved;
  }

  public async enqueueEditorialDraft(
    campaign: Campaign,
    draft: Omit<EditorialDraft, 'id' | 'createdAt'>,
  ): Promise<Campaign> {
    const newDraft: EditorialDraft = {
      ...draft,
      id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    const logEntry: ActionLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sourceModule: draft.sourceModule,
      action: 'editorial.draft.queued',
      summary: `Borrador enviado a La Voz del Conejo: "${draft.headline}".`,
      impact: 'local',
      timestamp: newDraft.createdAt,
    };

    const next: Campaign = {
      ...campaign,
      editorialInbox: [newDraft, ...campaign.editorialInbox].slice(0, 100),
      actionLog: [logEntry, ...campaign.actionLog].slice(0, 500),
    };
    const saved = await this.saveCampaign(next, draft.sourceModule);
    this.bus.emit('editorial.draft.queued', {
      campaignId: saved.id,
      draftId: newDraft.id,
      sourceModule: draft.sourceModule,
      headline: newDraft.headline,
    });
    return saved;
  }

  public exportCampaignJson(campaign: Campaign): string {
    const validated = CampaignSchema.parse(campaign);
    return JSON.stringify(validated, null, 2);
  }

  public async importCampaignJson(rawJson: string): Promise<Campaign> {
    const imported = parseImportedCampaignJson(rawJson);
    const cloned: Campaign = {
      ...imported,
      id: `camp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      updatedAt: new Date().toISOString(),
    };
    await this.storage.saveCampaign(cloned);
    await this.storage.setMeta(ACTIVE_CAMPAIGN_META_KEY, cloned.id);
    this.bus.emit('campaign.switched', { campaignId: cloned.id });
    return cloned;
  }
}
