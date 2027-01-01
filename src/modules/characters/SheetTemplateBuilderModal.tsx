import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  createCustomSheetTemplate,
  slugifyTemplateName,
  type AttributeDefinition,
  type AttributeModifierMode,
  type CustomFieldDefinition,
  type ProficiencyDefinition,
  type ProficiencyRankMode,
  type SheetTemplate,
  type VitalDefinition,
} from '@core/characters/sheetTemplates';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { Modal } from '@shared/ui/Modal';

interface SheetTemplateBuilderModalProps {
  readonly open: boolean;
  readonly locale: SupportedLocale;
  readonly existingCustomTemplates: readonly SheetTemplate[];
  readonly onClose: () => void;
  readonly onCreateTemplate: (template: SheetTemplate) => Promise<void>;
}

const DEFAULT_ATTRS: AttributeDefinition[] = [
  { key: 'fuerza', label: 'Fuerza', abbr: 'FUE', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
  { key: 'destreza', label: 'Destreza', abbr: 'DES', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
  { key: 'intelecto', label: 'Intelecto', abbr: 'INT', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
  { key: 'voluntad', label: 'Voluntad', abbr: 'VOL', defaultValue: 10, min: 1, max: 30, modifierMode: 'd20' },
];

const DEFAULT_VITALS: VitalDefinition[] = [
  { key: 'level', label: 'Nivel', unit: '', defaultValue: 1, isPool: false },
  { key: 'hp', label: 'Salud / Vitalidad', unit: 'PV', defaultValue: 12, isPool: true },
  { key: 'armorClass', label: 'Defensa', unit: '', defaultValue: 10, isPool: false },
];

export function SheetTemplateBuilderModal({
  open,
  locale,
  existingCustomTemplates,
  onClose,
  onCreateTemplate,
}: SheetTemplateBuilderModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [attributes, setAttributes] = useState<AttributeDefinition[]>(DEFAULT_ATTRS);
  const [vitals, setVitals] = useState<VitalDefinition[]>(DEFAULT_VITALS);
  const [proficiencies, setProficiencies] = useState<ProficiencyDefinition[]>([
    { key: 'sigilo', label: 'Sigilo', linkedAttributeKey: 'destreza', category: 'skill', rankMode: 'numeric' },
    { key: 'atletismo', label: 'Atletismo', linkedAttributeKey: 'fuerza', category: 'skill', rankMode: 'numeric' },
  ]);
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>([
    { key: 'arquetipo', label: 'Arquetipo / Origen', placeholder: 'Ej: Cazador nocturno' },
  ]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newAttrLabel, setNewAttrLabel] = useState('');
  const [newAttrAbbr, setNewAttrAbbr] = useState('');
  const [newAttrMode, setNewAttrMode] = useState<AttributeModifierMode>('d20');

  const [newVitalLabel, setNewVitalLabel] = useState('');
  const [newVitalIsPool, setNewVitalIsPool] = useState(false);

  const [newSkillLabel, setNewSkillLabel] = useState('');
  const [newSkillAttr, setNewSkillAttr] = useState('fuerza');
  const [newSkillMode, setNewSkillMode] = useState<ProficiencyRankMode>('numeric');

  const [newFieldLabel, setNewFieldLabel] = useState('');

  function addAttribute(): void {
    const label = newAttrLabel.trim();
    if (!label) return;
    const key = slugifyTemplateName(label).replace(/-/g, '_');
    if (attributes.some((a) => a.key === key)) return;
    setAttributes((prev) => [
      ...prev,
      {
        key,
        label,
        abbr: (newAttrAbbr.trim() || label.slice(0, 3)).toUpperCase(),
        defaultValue: newAttrMode === 'd20' ? 10 : 0,
        min: newAttrMode === 'd20' ? 1 : -10,
        max: newAttrMode === 'd20' ? 30 : 100,
        modifierMode: newAttrMode,
      },
    ]);
    setNewAttrLabel('');
    setNewAttrAbbr('');
  }

  function addVital(): void {
    const label = newVitalLabel.trim();
    if (!label) return;
    const key = slugifyTemplateName(label).replace(/-/g, '_');
    if (vitals.some((v) => v.key === key)) return;
    setVitals((prev) => [...prev, { key, label, unit: '', defaultValue: 10, isPool: newVitalIsPool }]);
    setNewVitalLabel('');
  }

  function addProficiency(): void {
    const label = newSkillLabel.trim();
    if (!label) return;
    const key = slugifyTemplateName(label).replace(/-/g, '_');
    if (proficiencies.some((p) => p.key === key)) return;
    setProficiencies((prev) => [
      ...prev,
      {
        key,
        label,
        linkedAttributeKey: newSkillAttr,
        category: 'skill',
        rankMode: newSkillMode,
      },
    ]);
    setNewSkillLabel('');
  }

  function addCustomField(): void {
    const label = newFieldLabel.trim();
    if (!label) return;
    const key = slugifyTemplateName(label).replace(/-/g, '_');
    if (customFields.some((f) => f.key === key)) return;
    setCustomFields((prev) => [...prev, { key, label, placeholder: '' }]);
    setNewFieldLabel('');
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setErrorMsg(null);
    try {
      const created = createCustomSheetTemplate({
        name,
        description,
        attributes,
        vitals,
        proficiencies,
        customFields,
        existingTemplates: existingCustomTemplates,
      });
      await onCreateTemplate(created);
      setName('');
      setDescription('');
      onClose();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'No se pudo crear la plantilla.');
    }
  }

  return (
    <Modal
      open={open}
      size="lg"
      title={pickLocale(locale, 'Personalizar y Bautizar Plantilla de Ficha', 'Create Named Custom Sheet Template')}
      subtitle={pickLocale(
        locale,
        'El nombre único se usa para validar compatibilidad antes de importar cualquier archivo .sheet.json.',
        'The unique name is verified before importing any .sheet.json file to ensure compatibility.',
      )}
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {errorMsg && (
          <div className="rounded border border-[var(--ui-danger)]/60 bg-[var(--ui-danger)]/10 px-3 py-2 text-xs text-[var(--ui-danger)]">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="tpl-name" className="mb-1 block text-xs font-semibold text-[var(--ui-accent)]">
              {pickLocale(locale, 'Nombre único de la plantilla (obligatorio) *', 'Unique template name (required) *')}
            </label>
            <input
              id="tpl-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Aquelarre Casero, Vampiro V5, Sistema Mancos"
              className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="tpl-desc" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Descripción del sistema', 'System description')}
            </label>
            <input
              id="tpl-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Reglas o campaña donde se aplica"
              className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
          </div>
        </div>

        {/* Attributes builder */}
        <div className="surface-raised space-y-2 rounded p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ui-text)]">
              Atributos ({attributes.length})
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {attributes.map((attr) => (
              <span
                key={attr.key}
                className="surface-recessed inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs text-[var(--ui-text)]"
              >
                <span className="font-mono-tech text-[10px] text-[var(--ui-accent)]">{attr.abbr}</span>
                {attr.label}
                <span className="text-[10px] text-[var(--ui-text-muted)]">({attr.modifierMode})</span>
                {attributes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setAttributes((prev) => prev.filter((a) => a.key !== attr.key))}
                    className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <input
              type="text"
              value={newAttrLabel}
              onChange={(e) => setNewAttrLabel(e.target.value)}
              placeholder="Nuevo atributo (ej. Cordura)"
              className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)] sm:col-span-2"
            />
            <input
              type="text"
              maxLength={6}
              value={newAttrAbbr}
              onChange={(e) => setNewAttrAbbr(e.target.value)}
              placeholder="Abrev. (COR)"
              className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
            <div className="flex gap-1.5">
              <select
                value={newAttrMode}
                onChange={(e) => setNewAttrMode(e.target.value as AttributeModifierMode)}
                className="surface-recessed flex-1 rounded px-2 py-1.5 text-xs text-[var(--ui-text)]"
              >
                <option value="d20">Mod d20</option>
                <option value="raw">Directo</option>
              </select>
              <button type="button" onClick={addAttribute} className="btn-slate rounded px-2.5 py-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Vitals builder */}
        <div className="surface-raised space-y-2 rounded p-3.5">
          <span className="text-xs font-semibold text-[var(--ui-text)]">
            Valores Vitales y Combate ({vitals.length})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {vitals.map((vital) => (
              <span
                key={vital.key}
                className="surface-recessed inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs text-[var(--ui-text)]"
              >
                {vital.label}
                {vital.isPool && <span className="font-mono-tech text-[10px] text-[var(--ui-accent)]">act/máx</span>}
                {vitals.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setVitals((prev) => prev.filter((v) => v.key !== vital.key))}
                    className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newVitalLabel}
              onChange={(e) => setNewVitalLabel(e.target.value)}
              placeholder="Ej: Estrés, Suerte, Armadura, Maná"
              className="surface-recessed flex-1 rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ui-text-secondary)]">
              <input
                type="checkbox"
                checked={newVitalIsPool}
                onChange={(e) => setNewVitalIsPool(e.target.checked)}
              />
              Actual / Máximo
            </label>
            <button type="button" onClick={addVital} className="btn-slate rounded px-2.5 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Skills / Proficiencies builder */}
        <div className="surface-raised space-y-2 rounded p-3.5">
          <span className="text-xs font-semibold text-[var(--ui-text)]">
            Competencias y Habilidades ({proficiencies.length})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {proficiencies.map((prof) => (
              <span
                key={prof.key}
                className="surface-recessed inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs text-[var(--ui-text)]"
              >
                {prof.label}
                <span className="font-mono-tech text-[10px] text-[var(--ui-text-muted)]">
                  [{prof.linkedAttributeKey || '-'} · {prof.rankMode}]
                </span>
                <button
                  type="button"
                  onClick={() => setProficiencies((prev) => prev.filter((p) => p.key !== prof.key))}
                  className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <input
              type="text"
              value={newSkillLabel}
              onChange={(e) => setNewSkillLabel(e.target.value)}
              placeholder="Habilidad (ej. Ocultismo)"
              className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
            <select
              value={newSkillAttr}
              onChange={(e) => setNewSkillAttr(e.target.value)}
              className="surface-recessed rounded px-2 py-1.5 text-xs text-[var(--ui-text)]"
            >
              <option value="">Sin atributo base</option>
              {attributes.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.label}
                </option>
              ))}
            </select>
            <select
              value={newSkillMode}
              onChange={(e) => setNewSkillMode(e.target.value as ProficiencyRankMode)}
              className="surface-recessed rounded px-2 py-1.5 text-xs text-[var(--ui-text)]"
            >
              <option value="numeric">Valor numérico / %</option>
              <option value="boolean">Competente (Sí/No)</option>
              <option value="dnd5e">Rangos 5e (Comp/Pericia)</option>
              <option value="pf2e">Rangos TEML</option>
            </select>
            <button
              type="button"
              onClick={addProficiency}
              className="btn-slate inline-flex items-center justify-center gap-1 rounded px-2.5 py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Añadir
            </button>
          </div>
        </div>

        {/* Extra custom fields */}
        <div className="surface-raised space-y-2 rounded p-3.5">
          <span className="text-xs font-semibold text-[var(--ui-text)]">
            Campos de texto extra ({customFields.length})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {customFields.map((field) => (
              <span
                key={field.key}
                className="surface-recessed inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs text-[var(--ui-text)]"
              >
                {field.label}
                <button
                  type="button"
                  onClick={() => setCustomFields((prev) => prev.filter((f) => f.key !== field.key))}
                  className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              placeholder="Ej: Clan, Casa Noble, Profesión, Deidad"
              className="surface-recessed flex-1 rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
            <button type="button" onClick={addCustomField} className="btn-slate rounded px-2.5 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--ui-border)] pt-3">
          <button type="button" onClick={onClose} className="btn-slate rounded px-3.5 py-2 text-xs">
            {pickLocale(locale, 'Cancelar', 'Cancel')}
          </button>
          <button type="submit" className="btn-brass rounded px-4 py-2 text-xs font-semibold">
            {pickLocale(locale, 'Guardar y bautizar plantilla', 'Save named template')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
