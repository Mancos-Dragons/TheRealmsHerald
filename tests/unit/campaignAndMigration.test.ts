import { describe, expect, it } from 'vitest';
import { CampaignService } from '@core/campaign/CampaignService';
import {
  migrateFromLegacyLocalStorage,
  parseImportedNewspaperJson,
} from '@core/campaign/legacyMigrator';
import { createDefaultCampaign } from '@core/campaign/schemas';
import { DiceEngine } from '@core/dice/DiceEngine';
import { SecurityError } from '@core/errors/DomainError';
import { TypedEventBus } from '@core/events/EventBus';
import { InMemoryStorageAdapter } from '@core/storage/StorageAdapter';
import {
  addItemToNewspaper,
  deleteItemFromNewspaper,
  moveNewspaperItem,
} from '@modules/newspaper/newspaperLogic';
import { generateProceduralRumor } from '@modules/rumors/rumorsEngine';

function createMockStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => [...store.keys()][index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe('CampaignService & Legacy Migration', () => {
  it('bootstraps a default campaign, advances date, and queues editorial drafts', async () => {
    const storage = new InMemoryStorageAdapter();
    const bus = new TypedEventBus();
    const service = new CampaignService(storage, bus);

    const boot = await service.bootstrap();
    expect(boot.campaigns).toHaveLength(1);
    expect(boot.activeCampaign.schemaVersion).toBe(1);

    const advanced = await service.advanceDate(boot.activeCampaign, 7);
    expect(advanced.currentDateIso).toBe('1492-01-15');
    expect(advanced.newspaper.config.currentDate).toBe('1492-01-15');
    expect(advanced.actionLog[0]?.action).toBe('timeline.date.advanced');

    const withDraft = await service.enqueueEditorialDraft(advanced, {
      sourceModule: 'rumors',
      suggestedType: 'news',
      headline: 'Escándalo en la herrería',
      body: 'Se rumorea que Silas forja armas prohibidas.',
    });
    expect(withDraft.editorialInbox).toHaveLength(1);

    const exported = service.exportCampaignJson(withDraft);
    const reimported = await service.importCampaignJson(exported);
    expect(reimported.editorialInbox[0]?.headline).toBe('Escándalo en la herrería');
  });

  it('migrates legacy localStorage data and deletes insecure plaintext ai_config', () => {
    const mockLegacy = createMockStorage({
      ai_config: JSON.stringify({ baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-synthetic-000', model: 'gpt-4o-mini' }),
      trh_newspaper_data: JSON.stringify({
        config: { name: 'Gaceta Legada', price: '1 Plata' },
        items: {
          '1': [
            {
              id: 'old-1',
              type: 'news',
              title: 'Titular legado',
              body: 'Contenido',
              image: 'javascript:alert(1)',
            },
          ],
        },
      }),
    });

    const report = migrateFromLegacyLocalStorage(mockLegacy);
    expect(report.removedLegacyApiKey).toBe(true);
    expect(mockLegacy.getItem('ai_config')).toBeNull();
    expect(report.migratedCampaign?.newspaper.config.name).toBe('Gaceta Legada');
    expect(report.migratedCampaign?.newspaper.itemsByPage['1']?.[0]?.image).toBe('');
  });

  it('imports legacy v0.8.5 newspaper JSON safely and blocks prototype pollution', () => {
    const validLegacy = JSON.stringify({
      meta: { version: '0.8.5' },
      config: { name: 'El Heraldo', price: '3 Cobres' },
      items: { '1': [{ id: '1', type: 'news', title: 'Prueba', body: 'Texto' }] },
    });
    const state = parseImportedNewspaperJson(validLegacy);
    expect(state.config.name).toBe('El Heraldo');
    expect(state.itemsByPage['1']).toHaveLength(1);

    expect(() => parseImportedNewspaperJson('{"__proto__":{"x":1}}')).toThrow(SecurityError);
  });
});

describe('Newspaper & Rumors Module Logic', () => {
  it('shifts pages forward on special cover insert and backward when page 1 empties', () => {
    const base = createDefaultCampaign().newspaper;
    const withSpecial = addItemToNewspaper(base, 1, {
      id: 'cover-1',
      type: 'special',
      title: 'Fugitivo',
      body: 'Buscado por robo',
      size: 'span-12',
      image: '',
      specialStyle: 'style-wanted',
      extra: '500 PO',
      sealIcon: null,
      sealImage: null,
    });

    expect(withSpecial.itemsByPage['1']?.[0]?.id).toBe('cover-1');
    expect(withSpecial.itemsByPage['2']?.[0]?.id).toBe('news-welcome-1');

    const afterDelete = deleteItemFromNewspaper(withSpecial, 1, 'cover-1');
    expect(afterDelete.itemsByPage['1']?.[0]?.id).toBe('news-welcome-1');

    const moved = moveNewspaperItem(afterDelete, 1, 2, 'news-welcome-1');
    expect(moved.itemsByPage['2']?.[0]?.id).toBe('news-welcome-1');
  });

  it('generates procedural rumors deterministically with injected DiceEngine', () => {
    const fixedDice = new DiceEngine(() => 0);
    const rumor = generateProceduralRumor(
      {
        town: 'Oakhaven',
        npcName: 'Bram',
        npcRole: 'Tabernero',
        category: 'local',
        veracity: 'false',
        locale: 'es',
      },
      fixedDice,
    );

    expect(rumor.rumorText).toContain('Oakhaven');
    expect(rumor.rumorText).toContain('Bram');
    expect(rumor.veracity).toBe('false');
    expect(rumor.dmNotes.length).toBeGreaterThan(10);
  });
});
