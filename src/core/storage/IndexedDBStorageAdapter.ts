import Dexie, { type Table } from 'dexie';
import { StorageError } from '@core/errors/DomainError';
import { CampaignSchema, type Campaign } from '@core/campaign/schemas';
import type { StorageAdapter } from '@core/storage/StorageAdapter';

interface MetaRecord {
  readonly key: string;
  readonly value: string;
}

class RealmsHeraldDatabase extends Dexie {
  public campaigns!: Table<Campaign, string>;
  public metadata!: Table<MetaRecord, string>;

  public constructor(dbName: string) {
    super(dbName);
    this.version(1).stores({
      campaigns: 'id, updatedAt, name',
      metadata: 'key',
    });
  }
}

export class IndexedDBStorageAdapter implements StorageAdapter {
  private readonly db: RealmsHeraldDatabase;

  public constructor(dbName: string = 'TheRealmsHeraldDB') {
    this.db = new RealmsHeraldDatabase(dbName);
  }

  public async listCampaigns(): Promise<Campaign[]> {
    try {
      const records = await this.db.campaigns.orderBy('updatedAt').reverse().toArray();
      const valid: Campaign[] = [];
      for (const record of records) {
        const parsed = CampaignSchema.safeParse(record);
        if (parsed.success) {
          valid.push(parsed.data);
        }
      }
      return valid;
    } catch (error) {
      throw new StorageError('No se pudieron listar las campañas desde IndexedDB.', String(error));
    }
  }

  public async getCampaign(id: string): Promise<Campaign | null> {
    try {
      const record = await this.db.campaigns.get(id);
      if (!record) {
        return null;
      }
      const parsed = CampaignSchema.safeParse(record);
      return parsed.success ? parsed.data : null;
    } catch (error) {
      throw new StorageError(`No se pudo cargar la campaña "${id}".`, String(error));
    }
  }

  public async saveCampaign(campaign: Campaign): Promise<void> {
    const validated = CampaignSchema.parse(campaign);
    try {
      await this.db.campaigns.put(validated);
    } catch (error) {
      throw new StorageError('No se pudo guardar la campaña en IndexedDB.', String(error));
    }
  }

  public async deleteCampaign(id: string): Promise<void> {
    try {
      await this.db.campaigns.delete(id);
    } catch (error) {
      throw new StorageError(`No se pudo eliminar la campaña "${id}".`, String(error));
    }
  }

  public async getMeta(key: string): Promise<string | null> {
    try {
      const record = await this.db.metadata.get(key);
      return record ? record.value : null;
    } catch (error) {
      throw new StorageError(`No se pudo leer metadato "${key}".`, String(error));
    }
  }

  public async setMeta(key: string, value: string): Promise<void> {
    try {
      await this.db.metadata.put({ key, value });
    } catch (error) {
      throw new StorageError(`No se pudo guardar metadato "${key}".`, String(error));
    }
  }
}
