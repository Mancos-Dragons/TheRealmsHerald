import type { Campaign } from '@core/campaign/schemas';

export interface StorageAdapter {
  listCampaigns(): Promise<Campaign[]>;
  getCampaign(id: string): Promise<Campaign | null>;
  saveCampaign(campaign: Campaign): Promise<void>;
  deleteCampaign(id: string): Promise<void>;
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;
}

export class InMemoryStorageAdapter implements StorageAdapter {
  private readonly campaigns = new Map<string, Campaign>();
  private readonly meta = new Map<string, string>();

  public async listCampaigns(): Promise<Campaign[]> {
    return [...this.campaigns.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public async getCampaign(id: string): Promise<Campaign | null> {
    return this.campaigns.get(id) ?? null;
  }

  public async saveCampaign(campaign: Campaign): Promise<void> {
    this.campaigns.set(campaign.id, structuredClone(campaign));
  }

  public async deleteCampaign(id: string): Promise<void> {
    this.campaigns.delete(id);
  }

  public async getMeta(key: string): Promise<string | null> {
    return this.meta.get(key) ?? null;
  }

  public async setMeta(key: string, value: string): Promise<void> {
    this.meta.set(key, value);
  }
}
