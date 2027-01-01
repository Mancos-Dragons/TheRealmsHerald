import { Copy, History, KeyRound, Lock, MonitorPlay, Save } from 'lucide-react';
import type { WorldNpcEntity } from '@core/characters/npcRegistry';
import {
  getSheetLevel,
  getSheetProficiencyBonus,
  type CharacterNpcLink,
  type CharacterSheetData,
  type StoredCharacterSheet,
} from '@core/characters/sheetIntegrity';
import {
  calculateAttributeModifier,
  calculateProficiencyTotal,
  formatSignedModifier,
  type ProficiencyDefinition,
  type ProficiencyRank,
  type SheetTemplate,
} from '@core/characters/sheetTemplates';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { NpcLinkerPanel } from './NpcLinkerPanel';

interface CharacterSheetEditorProps {
  readonly draft: CharacterSheetData;
  readonly template: SheetTemplate;
  readonly stored: StoredCharacterSheet | null;
  readonly availableNpcs: readonly WorldNpcEntity[];
  readonly locale: SupportedLocale;
  readonly onChangeDraft: (updater: (prev: CharacterSheetData) => CharacterSheetData) => void;
  readonly onSave: (event: React.FormEvent) => void;
  readonly onCopyCode: (code: string) => void;
  readonly onOpenHistory: () => void;
  readonly onProjectPublic: () => void;
  readonly onPreloadStarterNpcs: () => void;
}

const PF2E_RANKS: readonly { value: ProficiencyRank; label: string }[] = [
  { value: 'none', label: 'U' },
  { value: 'trained', label: 'T' },
  { value: 'expert', label: 'E' },
  { value: 'master', label: 'M' },
  { value: 'legendary', label: 'L' },
];

export function CharacterSheetEditor({
  draft,
  template,
  stored,
  availableNpcs,
  locale,
  onChangeDraft,
  onSave,
  onCopyCode,
  onOpenHistory,
  onProjectPublic,
  onPreloadStarterNpcs,
}: CharacterSheetEditorProps) {
  const level = getSheetLevel(draft);
  const profBonus = getSheetProficiencyBonus(draft);
  const saves = template.proficiencies.filter((p) => p.category === 'save');
  const skills = template.proficiencies.filter((p) => p.category !== 'save');

  function updateAttribute(key: string, value: number): void {
    onChangeDraft((prev) => ({
      ...prev,
      attributes: { ...prev.attributes, [key]: value },
    }));
  }

  function updateVital(key: string, field: 'current' | 'max', value: number): void {
    onChangeDraft((prev) => {
      const existing = prev.vitals[key] ?? { current: 0 };
      return {
        ...prev,
        vitals: { ...prev.vitals, [key]: { ...existing, [field]: value } },
      };
    });
  }

  function updateProficiencyRank(key: string, rank: ProficiencyRank): void {
    onChangeDraft((prev) => ({
      ...prev,
      proficiencies: {
        ...prev.proficiencies,
        [key]: { ...(prev.proficiencies[key] ?? {}), rank },
      },
    }));
  }

  function updateProficiencyNumeric(key: string, numericValue: number): void {
    onChangeDraft((prev) => ({
      ...prev,
      proficiencies: {
        ...prev.proficiencies,
        [key]: { rank: prev.proficiencies[key]?.rank ?? 'none', numericValue },
      },
    }));
  }

  function handleAddLink(link: CharacterNpcLink): void {
    onChangeDraft((prev) => ({ ...prev, links: [...prev.links, link] }));
  }

  function handleRemoveLink(linkId: string): void {
    onChangeDraft((prev) => ({
      ...prev,
      links: prev.links.filter((item) => item.id !== linkId),
    }));
  }

  return (
    <form onSubmit={onSave} className="mx-auto max-w-5xl space-y-5">
      {/* DM Verification Code Control Bar (No Content Hashing) */}
      <section className="surface-raised rounded-md p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
            <span className="text-xs font-semibold text-[var(--ui-text)]">
              {pickLocale(
                locale,
                'Control de Integridad por Código del DM (Previo → Actual)',
                'DM Verification Code Control (Previous → Current)',
              )}
            </span>
            <span className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2 py-0.5 text-[10px] font-medium text-[var(--ui-accent)]">
              {template.name}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {stored && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px]"
              >
                <History className="h-3.5 w-3.5" strokeWidth={1.75} />
                Sync #{stored.syncVersion} ({stored.codeHistory.length})
              </button>
            )}
            <button
              type="button"
              onClick={onProjectPublic}
              className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px]"
            >
              <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Proyectar público', 'Project public')}
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <div className="surface-recessed flex items-center justify-between rounded px-3 py-2">
            <div>
              <span className="font-mono-tech block text-[10px] text-[var(--ui-text-muted)] uppercase">
                {pickLocale(locale, 'Código previo (carga anterior)', 'Previous code')}
              </span>
              <span className="font-mono-tech text-xs text-[var(--ui-text-secondary)]">
                {stored ? stored.previousSecurityCode ?? 'CARGA INICIAL' : 'PENDIENTE'}
              </span>
            </div>
            {stored?.previousSecurityCode && (
              <button
                type="button"
                onClick={() => onCopyCode(stored.previousSecurityCode!)}
                className="text-[var(--ui-text-muted)] hover:text-[var(--ui-accent)]"
                aria-label="Copiar código previo"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="surface-recessed flex items-center justify-between rounded px-3 py-2">
            <div>
              <span className="font-mono-tech block text-[10px] text-[var(--ui-accent)] uppercase">
                {pickLocale(locale, 'Código actual esperado en próxima carga', 'Current expected code')}
              </span>
              <span className="font-mono-tech text-xs font-semibold text-[var(--ui-text)]">
                {stored ? stored.currentSecurityCode : 'SE GENERARÁ AL GUARDAR'}
              </span>
            </div>
            {stored && (
              <button
                type="button"
                onClick={() => onCopyCode(stored.currentSecurityCode)}
                className="text-[var(--ui-text-muted)] hover:text-[var(--ui-accent)]"
                aria-label="Copiar código actual"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Core Identity */}
      <section className="surface-raised space-y-4 rounded-md p-5">
        <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
          {pickLocale(locale, 'Identidad del Personaje', 'Character Identity')}
        </h2>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label htmlFor="pc-name" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Nombre del PJ *
            </label>
            <input
              id="pc-name"
              type="text"
              required
              value={draft.name}
              onChange={(e) => onChangeDraft((p) => ({ ...p, name: e.target.value }))}
              placeholder="Ej: Lyra Vientoplata"
              className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="pc-player" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Jugador
            </label>
            <input
              id="pc-player"
              type="text"
              value={draft.playerName}
              onChange={(e) => onChangeDraft((p) => ({ ...p, playerName: e.target.value }))}
              className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="pc-class" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Clase / Arquetipo
            </label>
            <input
              id="pc-class"
              type="text"
              value={draft.classRole}
              onChange={(e) => onChangeDraft((p) => ({ ...p, classRole: e.target.value }))}
              placeholder="Ej: Exploradora / Guerrero"
              className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label htmlFor="pc-ancestry" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Linaje / Especie
            </label>
            <input
              id="pc-ancestry"
              type="text"
              value={draft.ancestry}
              onChange={(e) => onChangeDraft((p) => ({ ...p, ancestry: e.target.value }))}
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="pc-town" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Origen / Ciudad
            </label>
            <input
              id="pc-town"
              type="text"
              value={draft.hometown}
              onChange={(e) => onChangeDraft((p) => ({ ...p, hometown: e.target.value }))}
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="pc-faction" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Facción / Afiliación
            </label>
            <input
              id="pc-faction"
              type="text"
              value={draft.faction}
              onChange={(e) => onChangeDraft((p) => ({ ...p, faction: e.target.value }))}
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
          </div>
        </div>
      </section>

      {/* Attributes & Vitals */}
      <section className="surface-raised space-y-4 rounded-md p-5">
        <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
          {pickLocale(locale, 'Atributos y Valores Vitales', 'Attributes & Vitals')}
        </h2>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {template.attributes.map((attr) => {
            const score = draft.attributes[attr.key] ?? attr.defaultValue;
            const mod = calculateAttributeModifier(score, attr.modifierMode);
            return (
              <div
                key={attr.key}
                className="surface-recessed flex flex-col items-center rounded p-3 text-center"
              >
                <span className="font-mono-tech text-[10px] tracking-wider text-[var(--ui-accent)] uppercase">
                  {attr.abbr}
                </span>
                <span className="text-[11px] text-[var(--ui-text-secondary)]">{attr.label}</span>
                <input
                  type="number"
                  aria-label={attr.label}
                  min={attr.min}
                  max={attr.max}
                  value={score}
                  onChange={(e) => updateAttribute(attr.key, Number(e.target.value) || 0)}
                  className="font-mono-tech mt-1.5 w-16 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] py-1 text-center text-base font-bold text-[var(--ui-text)]"
                />
                {attr.modifierMode === 'd20' && (
                  <span className="font-mono-tech mt-1.5 rounded bg-[var(--ui-accent)]/15 px-2 py-0.5 text-xs font-semibold text-[var(--ui-accent-hover)]">
                    {formatSignedModifier(mod)}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {template.vitals.map((vital) => {
            const val = draft.vitals[vital.key] ?? {
              current: vital.defaultValue,
              max: vital.isPool ? vital.defaultValue : undefined,
            };
            return (
              <div key={vital.key} className="surface-recessed rounded p-2.5">
                <span className="block text-[11px] text-[var(--ui-text-secondary)]">
                  {vital.label} {vital.unit ? `(${vital.unit})` : ''}
                </span>
                {vital.isPool ? (
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="number"
                      aria-label={`${vital.label} actual`}
                      value={val.current}
                      onChange={(e) => updateVital(vital.key, 'current', Number(e.target.value) || 0)}
                      className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-xs font-semibold text-[var(--ui-text)]"
                    />
                    <span className="text-xs text-[var(--ui-text-muted)]">/</span>
                    <input
                      type="number"
                      aria-label={`${vital.label} máximo`}
                      value={val.max ?? val.current}
                      onChange={(e) => updateVital(vital.key, 'max', Number(e.target.value) || 0)}
                      className="font-mono-tech w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-xs text-[var(--ui-text-secondary)]"
                    />
                  </div>
                ) : (
                  <input
                    type="number"
                    aria-label={vital.label}
                    value={val.current}
                    onChange={(e) => updateVital(vital.key, 'current', Number(e.target.value) || 0)}
                    className="font-mono-tech mt-1 w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1 text-sm font-semibold text-[var(--ui-text)]"
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Saving Throws & Skills / Proficiencies */}
      {template.proficiencies.length > 0 && (
        <section className="surface-raised space-y-4 rounded-md p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
              {pickLocale(locale, 'Tiradas de Salvación y Competencias', 'Saving Throws & Proficiencies')}
            </h2>
            <span className="font-mono-tech text-xs text-[var(--ui-text-muted)]">
              Nv. {level} · Comp. {formatSignedModifier(profBonus)}
            </span>
          </div>

          {saves.length > 0 && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {saves.map((def) => (
                <ProficiencyRow
                  key={def.key}
                  definition={def}
                  draft={draft}
                  template={template}
                  profBonus={profBonus}
                  level={level}
                  onRankChange={updateProficiencyRank}
                  onNumericChange={updateProficiencyNumeric}
                />
              ))}
            </div>
          )}

          {skills.length > 0 && (
            <div className="grid grid-cols-1 gap-2 border-t border-[var(--ui-border)] pt-3 sm:grid-cols-2 lg:grid-cols-3">
              {skills.map((def) => (
                <ProficiencyRow
                  key={def.key}
                  definition={def}
                  draft={draft}
                  template={template}
                  profBonus={profBonus}
                  level={level}
                  onRankChange={updateProficiencyRank}
                  onNumericChange={updateProficiencyNumeric}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* System-specific fields, Traits, Gear & Notes */}
      <section className="surface-raised space-y-4 rounded-md p-5">
        <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
          {pickLocale(locale, 'Rasgos, Equipo y Detalles del Sistema', 'Features, Gear & System Details')}
        </h2>

        {template.customFields.length > 0 && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {template.customFields.map((field) => (
              <div key={field.key}>
                <label className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                  {field.label}
                </label>
                <input
                  type="text"
                  value={draft.customFields[field.key] ?? ''}
                  placeholder={field.placeholder}
                  onChange={(e) =>
                    onChangeDraft((prev) => ({
                      ...prev,
                      customFields: { ...prev.customFields, [field.key]: e.target.value },
                    }))
                  }
                  className="surface-recessed w-full rounded px-3 py-1.5 text-xs text-[var(--ui-text)]"
                />
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label htmlFor="pc-features" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Rasgos, Dotes y Habilidades
            </label>
            <textarea
              id="pc-features"
              rows={3}
              value={draft.features}
              onChange={(e) => onChangeDraft((p) => ({ ...p, features: e.target.value }))}
              className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="pc-equipment" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Equipo e Inventario Clave
            </label>
            <textarea
              id="pc-equipment"
              rows={3}
              value={draft.equipment}
              onChange={(e) => onChangeDraft((p) => ({ ...p, equipment: e.target.value }))}
              className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="pc-spells" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Conjuros y Recursos
            </label>
            <textarea
              id="pc-spells"
              rows={3}
              value={draft.spellsAndResources}
              onChange={(e) => onChangeDraft((p) => ({ ...p, spellsAndResources: e.target.value }))}
              className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="pc-public" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              Resumen público (proyectable)
            </label>
            <textarea
              id="pc-public"
              rows={3}
              value={draft.publicSummary}
              onChange={(e) => onChangeDraft((p) => ({ ...p, publicSummary: e.target.value }))}
              className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label
              htmlFor="pc-dm"
              className="mb-1 inline-flex items-center gap-1 text-xs text-[var(--ui-accent)]"
            >
              <Lock className="h-3 w-3" strokeWidth={1.75} />
              Notas privadas del DM (nunca proyectadas)
            </label>
            <textarea
              id="pc-dm"
              rows={3}
              value={draft.dmNotes}
              onChange={(e) => onChangeDraft((p) => ({ ...p, dmNotes: e.target.value }))}
              className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
            />
          </div>
        </div>
      </section>

      {/* Preloaded Campaign NPC Linker */}
      <NpcLinkerPanel
        availableNpcs={availableNpcs}
        links={draft.links}
        locale={locale}
        onAddLink={handleAddLink}
        onRemoveLink={handleRemoveLink}
        onPreloadStarterNpcs={onPreloadStarterNpcs}
      />

      <div className="flex justify-end">
        <button
          type="submit"
          className="btn-brass inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold"
        >
          <Save className="h-4 w-4" strokeWidth={1.75} />
          {stored
            ? pickLocale(locale, 'Guardar ficha y rotar código de control', 'Save sheet & rotate control code')
            : pickLocale(locale, 'Crear ficha y emitir código de control', 'Create sheet & issue control code')}
        </button>
      </div>
    </form>
  );
}

function ProficiencyRow({
  definition,
  draft,
  template,
  profBonus,
  level,
  onRankChange,
  onNumericChange,
}: {
  readonly definition: ProficiencyDefinition;
  readonly draft: CharacterSheetData;
  readonly template: SheetTemplate;
  readonly profBonus: number;
  readonly level: number;
  readonly onRankChange: (key: string, rank: ProficiencyRank) => void;
  readonly onNumericChange: (key: string, val: number) => void;
}) {
  const state = draft.proficiencies[definition.key];
  const rank = state?.rank ?? 'none';
  const total = calculateProficiencyTotal({
    definition,
    state,
    attributes: draft.attributes,
    template,
    proficiencyBonus: profBonus,
    level,
  });

  return (
    <div className="surface-recessed flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-xs">
      <div className="flex min-w-0 items-center gap-2">
        {definition.rankMode === 'boolean' && (
          <input
            type="checkbox"
            aria-label={definition.label}
            checked={rank === 'proficient'}
            onChange={(e) => onRankChange(definition.key, e.target.checked ? 'proficient' : 'none')}
          />
        )}
        {definition.rankMode === 'dnd5e' && (
          <select
            aria-label={`Competencia ${definition.label}`}
            value={rank === 'expertise' || rank === 'proficient' ? rank : 'none'}
            onChange={(e) => onRankChange(definition.key, e.target.value as ProficiencyRank)}
            className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-1 py-0.5 text-[10px] text-[var(--ui-text)]"
          >
            <option value="none">—</option>
            <option value="proficient">Comp</option>
            <option value="expertise">Pericia</option>
          </select>
        )}
        {definition.rankMode === 'pf2e' && (
          <select
            aria-label={`Rango ${definition.label}`}
            value={rank}
            onChange={(e) => onRankChange(definition.key, e.target.value as ProficiencyRank)}
            className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-1 py-0.5 font-mono-tech text-[10px] text-[var(--ui-text)]"
          >
            {PF2E_RANKS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}
        {definition.rankMode === 'numeric' && (
          <input
            type="number"
            aria-label={`Valor ${definition.label}`}
            value={state?.numericValue ?? 0}
            onChange={(e) => onNumericChange(definition.key, Number(e.target.value) || 0)}
            className="font-mono-tech w-12 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-1 py-0.5 text-center text-[11px] text-[var(--ui-text)]"
          />
        )}
        <span className="truncate text-[var(--ui-text)]">{definition.label}</span>
      </div>
      <span className="font-mono-tech shrink-0 font-semibold text-[var(--ui-accent-hover)]">
        {formatSignedModifier(total)}
      </span>
    </div>
  );
}
