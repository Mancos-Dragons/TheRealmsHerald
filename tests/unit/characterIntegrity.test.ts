import { describe, expect, it } from 'vitest';
import {
  createStarterCampaignNpcs,
  extractNpcFacets,
  filterWorldNpcs,
} from '@core/characters/npcRegistry';
import {
  buildCharacterSheetEnvelope,
  createBlankCharacterForTemplate,
  generateSecurityCode,
  isValidSecurityCodeFormat,
  saveCharacterWithRotatedCode,
  syncWorldEntitiesFromRoster,
  verifyCharacterSheetImport,
} from '@core/characters/sheetIntegrity';
import {
  BUILT_IN_SHEET_TEMPLATES,
  calculateAttributeModifier,
  calculateProficiencyTotal,
  createCustomSheetTemplate,
} from '@core/characters/sheetTemplates';
import { DiceEngine } from '@core/dice/DiceEngine';
import { RULES_GUIDES } from '@modules/guides/data/rulesGuides';
import { reorderRumorList } from '@modules/rumors/rumorsEngine';

const DND5E_TEMPLATE = BUILT_IN_SHEET_TEMPLATES[0]!;
const PF2E_TEMPLATE = BUILT_IN_SHEET_TEMPLATES[1]!;

describe('Character Sheet Rotating Security Codes & Compatibility Verification', () => {
  it('initializes blank unsaved drafts cleanly for every built-in template without throwing', () => {
    for (const template of BUILT_IN_SHEET_TEMPLATES) {
      const blank = createBlankCharacterForTemplate(template);
      expect(blank.name).toBe('');
      expect(blank.templateId).toBe(template.id);
      expect(Object.keys(blank.attributes).length).toBe(template.attributes.length);
    }
  });

  it('rotates DM verification codes, verifies exact updates, detects stale and altered codes', () => {
    const codeSeq = ['TRH-AAAA-1111', 'TRH-BBBB-2222', 'TRH-CCCC-3333'];
    let idx = 0;
    const nextCode = () => codeSeq[idx++] ?? generateSecurityCode();

    const baseDraft = {
      ...createBlankCharacterForTemplate(DND5E_TEMPLATE),
      id: 'pc-lyra-01',
      name: 'Lyra Vientoplata',
      playerName: 'Jugador Sintético',
      classRole: 'Exploradora',
      attributes: { str: 10, dex: 16, con: 14, int: 12, wis: 15, cha: 11 },
    };

    const sync1 = saveCharacterWithRotatedCode({
      rawData: baseDraft,
      existing: null,
      action: 'created',
      codeGenerator: nextCode,
    });
    expect(sync1.syncVersion).toBe(1);
    expect(sync1.previousSecurityCode).toBeNull();
    expect(sync1.currentSecurityCode).toBe('TRH-AAAA-1111');
    expect(isValidSecurityCodeFormat(sync1.currentSecurityCode)).toBe(true);

    // 1. Valid new character import into empty campaign
    const env1Json = JSON.stringify(buildCharacterSheetEnvelope(sync1, DND5E_TEMPLATE));
    const checkNew = verifyCharacterSheetImport({
      rawJson: env1Json,
      importMode: 'new',
      expectedTemplateId: 'dnd5e',
      existingSheets: [],
      customTemplates: [],
    });
    expect(checkNew.status).toBe('valid_new');

    // 2. Importing as "new" when character already exists flags already_exists
    const checkAlreadyExists = verifyCharacterSheetImport({
      rawJson: env1Json,
      importMode: 'new',
      expectedTemplateId: 'dnd5e',
      existingSheets: [sync1],
      customTemplates: [],
    });
    expect(checkAlreadyExists.status).toBe('already_exists');

    // 3. Valid update when player returns sheet carrying DM's active code (TRH-AAAA-1111)
    const playerUpdatedEnvelope = buildCharacterSheetEnvelope(sync1, DND5E_TEMPLATE);
    playerUpdatedEnvelope.sheet = {
      ...playerUpdatedEnvelope.sheet,
      vitals: { ...playerUpdatedEnvelope.sheet.vitals, level: { current: 4 } },
    };
    const checkValidUpdate = verifyCharacterSheetImport({
      rawJson: JSON.stringify(playerUpdatedEnvelope),
      importMode: 'update',
      expectedTemplateId: 'dnd5e',
      targetCharacterId: sync1.data.id,
      existingSheets: [sync1],
      customTemplates: [],
    });
    expect(checkValidUpdate.status).toBe('valid_update');

    // Apply update -> DM rotates code TRH-AAAA-1111 -> TRH-BBBB-2222
    const sync2 = saveCharacterWithRotatedCode({
      rawData: checkValidUpdate.envelope.sheet,
      existing: sync1,
      action: 'verified_import',
      codeGenerator: nextCode,
    });
    expect(sync2.previousSecurityCode).toBe('TRH-AAAA-1111');
    expect(sync2.currentSecurityCode).toBe('TRH-BBBB-2222');

    // 4. Stale code detection: re-uploading old file with TRH-AAAA-1111 when DM expects TRH-BBBB-2222
    const checkStale = verifyCharacterSheetImport({
      rawJson: JSON.stringify(playerUpdatedEnvelope),
      importMode: 'update',
      expectedTemplateId: 'dnd5e',
      targetCharacterId: sync2.data.id,
      existingSheets: [sync2],
      customTemplates: [],
    });
    expect(checkStale.status).toBe('stale_code');
    expect(checkStale.expectedSecurityCode).toBe('TRH-BBBB-2222');
    expect(checkStale.previousSecurityCode).toBe('TRH-AAAA-1111');

    // 5. Altered / unknown code detection
    const alteredEnvelope = { ...playerUpdatedEnvelope, securityCode: 'TRH-FAKE-9999' };
    const checkMismatch = verifyCharacterSheetImport({
      rawJson: JSON.stringify(alteredEnvelope),
      importMode: 'update',
      expectedTemplateId: 'dnd5e',
      targetCharacterId: sync2.data.id,
      existingSheets: [sync2],
      customTemplates: [],
    });
    expect(checkMismatch.status).toBe('code_mismatch');
  });

  it('enforces baptized custom template names and blocks incompatible sheet templates before load', () => {
    const customTpl = createCustomSheetTemplate({
      name: 'Aquelarre Casero',
      description: 'Sistema medieval propio',
      attributes: [
        { key: 'fuerza', label: 'Fuerza', abbr: 'FUE', defaultValue: 12, min: 1, max: 25, modifierMode: 'raw' },
        { key: 'templanza', label: 'Templanza', abbr: 'TEM', defaultValue: 10, min: 1, max: 25, modifierMode: 'raw' },
      ],
      vitals: [
        { key: 'level', label: 'Rango', unit: '', defaultValue: 1, isPool: false },
        { key: 'hp', label: 'Salud', unit: 'PV', defaultValue: 15, isPool: true },
      ],
    });
    expect(customTpl.id).toBe('custom-aquelarre-casero');

    // Reject duplicate template name
    expect(() =>
      createCustomSheetTemplate({
        name: 'Aquelarre Casero',
        attributes: customTpl.attributes,
        vitals: customTpl.vitals,
        existingTemplates: [customTpl],
      }),
    ).toThrow();

    const customSheet = saveCharacterWithRotatedCode({
      rawData: { ...createBlankCharacterForTemplate(customTpl), name: 'Aldo el Boticario' },
      existing: null,
      action: 'created',
    });
    const customJson = JSON.stringify(buildCharacterSheetEnvelope(customSheet, customTpl));

    // Loading custom sheet when expecting D&D 5e MUST be rejected as incompatible_template
    const incompatibleCheck = verifyCharacterSheetImport({
      rawJson: customJson,
      importMode: 'new',
      expectedTemplateId: 'dnd5e',
      existingSheets: [],
      customTemplates: [customTpl],
    });
    expect(incompatibleCheck.status).toBe('incompatible_template');
    expect(incompatibleCheck.compatibilityIssues.length).toBeGreaterThan(0);

    // Loading custom sheet when expecting baptized "Aquelarre Casero" succeeds
    const compatibleCheck = verifyCharacterSheetImport({
      rawJson: customJson,
      importMode: 'new',
      expectedTemplateId: customTpl.id,
      existingSheets: [],
      customTemplates: [customTpl],
    });
    expect(compatibleCheck.status).toBe('valid_new');
  });

  it('computes D&D 5e and PF2e attribute modifiers and skill proficiency totals accurately', () => {
    expect(calculateAttributeModifier(16, 'd20')).toBe(3);
    expect(calculateAttributeModifier(8, 'd20')).toBe(-1);
    expect(calculateAttributeModifier(7, 'raw')).toBe(7);

    const stealth5e = DND5E_TEMPLATE.proficiencies.find((p) => p.key === 'stealth')!;
    expect(
      calculateProficiencyTotal({
        definition: stealth5e,
        state: { rank: 'expertise' },
        attributes: { dex: 16 },
        template: DND5E_TEMPLATE,
        proficiencyBonus: 3,
        level: 5,
      }),
    ).toBe(9);

    const stealthPf2e = PF2E_TEMPLATE.proficiencies.find((p) => p.key === 'stealth')!;
    expect(
      calculateProficiencyTotal({
        definition: stealthPf2e,
        state: { rank: 'expert' },
        attributes: { dex: 16 },
        template: PF2E_TEMPLATE,
        proficiencyBonus: 2,
        level: 4,
      }),
    ).toBe(11);
  });
});

describe('Preloaded NPC Registry & Multi-Facet Search', () => {
  it('filters preloaded NPCs by kingdom, domain, faction, and accent-insensitive name', () => {
    const starter = createStarterCampaignNpcs('2027-01-01T00:00:00.000Z');
    expect(starter.length).toBeGreaterThanOrEqual(6);

    const facets = extractNpcFacets(starter);
    expect(facets.kingdoms).toContain('Reino de Valoria');
    expect(facets.domains).toContain('Marca de Vado Verde');
    expect(facets.factions).toContain('Guardia de Vado Verde');

    const byKingdomAndFaction = filterWorldNpcs(starter, {
      kingdom: 'Reino de Valoria',
      faction: 'Guardia de Vado Verde',
    });
    expect(byKingdomAndFaction).toHaveLength(1);
    expect(byKingdomAndFaction[0]?.id).toBe('npc-capitana-valen');

    const byQueryNoAccents = filterWorldNpcs(starter, { query: 'doble moneda puerto niebla' });
    expect(byQueryNoAccents).toHaveLength(1);
    expect(byQueryNoAccents[0]?.domain).toBe('Puerto Niebla');
  });

  it('syncs character-to-NPC links while preserving DM-curated NPC kingdom, domain, and secrets', () => {
    const starter = createStarterCampaignNpcs('2027-01-01T00:00:00.000Z');
    const valen = starter.find((n) => n.id === 'npc-capitana-valen')!;

    const stored = saveCharacterWithRotatedCode({
      rawData: {
        ...createBlankCharacterForTemplate(DND5E_TEMPLATE),
        id: 'pc-lyra-01',
        name: 'Lyra Vientoplata',
        links: [
          {
            id: 'lnk-1',
            npcId: valen.id,
            entityName: valen.name,
            role: valen.role,
            faction: valen.faction,
            kingdom: valen.kingdom,
            domain: valen.domain,
            location: valen.location,
            relationKind: 'mentor',
            notes: 'Le enseñó a rastrear en el bosque viejo.',
          },
        ],
      },
      existing: null,
      action: 'created',
    });

    const synced = syncWorldEntitiesFromRoster([stored], starter);
    const updatedValen = synced.npcs.find((n) => n.id === valen.id);
    expect(updatedValen?.linkedCharacterIds).toEqual(['pc-lyra-01']);
    expect(updatedValen?.kingdom).toBe('Reino de Valoria');
    expect(updatedValen?.gmSecrets).toBe(valen.gmSecrets);
    expect(synced.relationships).toHaveLength(1);
    expect(synced.relationships[0]?.toNpcId).toBe(valen.id);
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
