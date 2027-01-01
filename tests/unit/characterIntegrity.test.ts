import { describe, expect, it } from 'vitest';
import {
  buildSignedEnvelope,
  formatShortHashCode,
  sealCharacterSheet,
  syncWorldEntitiesFromRoster,
  verifyImportedSheetEnvelope,
  type CharacterSheetData,
} from '@core/characters/sheetIntegrity';
import { DiceEngine } from '@core/dice/DiceEngine';
import { RULES_GUIDES } from '@modules/guides/data/rulesGuides';
import { reorderRumorList } from '@modules/rumors/rumorsEngine';

const SAMPLE_SHEET: CharacterSheetData = {
  id: 'pc-lyra-01',
  name: 'Lyra Vientoplata',
  playerName: 'Jugador Sintético',
  system: 'dnd5e',
  ancestry: 'Semielfa',
  classRole: 'Exploradora',
  level: 3,
  armorClass: 15,
  maxHp: 28,
  hometown: 'Vado Verde',
  faction: 'Vigías del Norte',
  publicSummary: 'Rastreadora veterana de los bosques del norte.',
  dmNotes: 'Secreto DM: porta la llave del sello antiguo.',
  stats: { str: 10, dex: 16, con: 14, int: 12, wis: 15, cha: 11 },
  links: [
    {
      id: 'lnk-1',
      entityName: 'Capitana Valen',
      role: 'Comandante de la Guardia',
      faction: 'Guardia de Vado Verde',
      location: 'Vado Verde',
      relationKind: 'mentor',
      notes: 'Le enseñó a rastrear en el bosque viejo.',
    },
  ],
};

describe('Character Sheet SHA-256 Hash Chain Integrity', () => {
  it('seals sequential revisions, verifies valid updates, detects tampering and missing intermediate updates', async () => {
    const rev1 = await sealCharacterSheet(SAMPLE_SHEET, null, 'Creación inicial');
    expect(rev1.revision).toBe(1);
    expect(rev1.previousHash).toBeNull();
    expect(rev1.currentHash).toMatch(/^[a-f0-9]{64}$/);
    expect(formatShortHashCode(rev1.currentHash)).toMatch(/^TRH-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/);

    // Valid new import into empty roster
    const env1Json = JSON.stringify(buildSignedEnvelope(rev1));
    const checkNew = await verifyImportedSheetEnvelope(env1Json, []);
    expect(checkNew.status).toBe('valid_new');

    // Duplicate import detection
    const checkDup = await verifyImportedSheetEnvelope(env1Json, [rev1]);
    expect(checkDup.status).toBe('duplicate');

    // Valid Rev 2 update chained from Rev 1
    const rev2 = await sealCharacterSheet({ ...SAMPLE_SHEET, level: 4, maxHp: 35 }, rev1);
    expect(rev2.revision).toBe(2);
    expect(rev2.previousHash).toBe(rev1.currentHash);

    const env2Json = JSON.stringify(buildSignedEnvelope(rev2));
    const checkUpdate = await verifyImportedSheetEnvelope(env2Json, [rev1]);
    expect(checkUpdate.status).toBe('valid_update');

    // Tampered file detection (modified level without resealing currentHash)
    const tamperedEnv = buildSignedEnvelope(rev2);
    tamperedEnv.sheet = { ...tamperedEnv.sheet, level: 20 };
    const checkTampered = await verifyImportedSheetEnvelope(JSON.stringify(tamperedEnv), [rev1]);
    expect(checkTampered.status).toBe('tampered');

    // Missing intermediate update detection (Rev 3 imported directly on top of Rev 1)
    const rev3 = await sealCharacterSheet({ ...SAMPLE_SHEET, level: 5, maxHp: 42 }, rev2);
    const checkSkip = await verifyImportedSheetEnvelope(
      JSON.stringify(buildSignedEnvelope(rev3)),
      [rev1],
    );
    expect(checkSkip.status).toBe('chain_mismatch');
    expect(checkSkip.expectedPreviousHash).toBe(rev1.currentHash);
    expect(checkSkip.expectedRevision).toBe(2);
  });

  it('syncs linked NPCs, roles, factions, and relationships into Campaign World Entities', async () => {
    const rev1 = await sealCharacterSheet(SAMPLE_SHEET, null);
    const world = syncWorldEntitiesFromRoster([rev1], []);

    expect(world.npcs).toHaveLength(1);
    expect(world.npcs[0]?.name).toBe('Capitana Valen');
    expect(world.npcs[0]?.role).toBe('Comandante de la Guardia');
    expect(world.npcs[0]?.linkedCharacterIds).toEqual(['pc-lyra-01']);
    expect(world.relationships).toHaveLength(1);
    expect(world.relationships[0]?.kind).toBe('mentor');
  });
});

describe('Dice Shorthands, Rumor Reordering & Rules Guides Safety', () => {
  it('supports adv and dis shorthand dice commands', () => {
    const seq = [4, 17];
    let idx = 0;
    const engine = new DiceEngine(() => seq[idx++] ?? 1);

    const adv = engine.roll('adv+3');
    expect(adv.rolls).toEqual([4, 17]);
    expect(adv.keptRolls).toEqual([17]);
    expect(adv.total).toBe(20);

    idx = 0;
    const dis = engine.roll('dis-1');
    expect(dis.keptRolls).toEqual([4]);
    expect(dis.total).toBe(3);
  });

  it('reorders rumors safely without mutating the original array', () => {
    const base = [
      { id: 'r1', town: 'A', npcName: 'N1', npcRole: 'R', category: 'local' as const, veracity: 'true' as const, rumorText: '1', dmNotes: 'd', source: 'procedural' as const, createdAt: '' },
      { id: 'r2', town: 'B', npcName: 'N2', npcRole: 'R', category: 'local' as const, veracity: 'half' as const, rumorText: '2', dmNotes: 'd', source: 'procedural' as const, createdAt: '' },
      { id: 'r3', town: 'C', npcName: 'N3', npcRole: 'R', category: 'local' as const, veracity: 'false' as const, rumorText: '3', dmNotes: 'd', source: 'procedural' as const, createdAt: '' },
    ];
    const moved = reorderRumorList(base, 2, 0);
    expect(moved.map((r) => r.id)).toEqual(['r3', 'r1', 'r2']);
    expect(base.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
  });

  it('verifies every Rules Guide entry has valid fields and optional systemNotes safely', () => {
    expect(RULES_GUIDES.length).toBeGreaterThanOrEqual(14);
    for (const guide of RULES_GUIDES) {
      expect(guide.title.es.length).toBeGreaterThan(2);
      expect(guide.steps.es.length).toBeGreaterThan(0);
      expect(Object.entries(guide.systemNotes ?? {})).toBeInstanceOf(Array);
    }
  });
});
