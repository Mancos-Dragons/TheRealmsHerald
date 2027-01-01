import { useMemo, useState } from 'react';
import {
  Download,
  SlidersHorizontal,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ActionLogEntry, Campaign } from '@core/campaign/schemas';
import { createStarterCampaignNpcs } from '@core/characters/npcRegistry';
import {
  buildCharacterSheetEnvelope,
  createBlankCharacterForTemplate,
  getSheetLevel,
  saveCharacterWithRotatedCode,
  syncWorldEntitiesFromRoster,
  type CharacterSheetData,
  type SheetImportVerification,
  type StoredCharacterSheet,
} from '@core/characters/sheetIntegrity';
import {
  BUILT_IN_SHEET_TEMPLATES,
  findSheetTemplate,
  getAllSheetTemplates,
  type SheetTemplate,
} from '@core/characters/sheetTemplates';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { Modal } from '@shared/ui/Modal';
import { SegmentedTabs } from '@shared/ui/SegmentedTabs';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';
import { CharacterSheetEditor } from './CharacterSheetEditor';
import { RELATION_LABELS } from './NpcLinkerPanel';
import { SheetImportModal } from './SheetImportModal';
import { SheetTemplateBuilderModal } from './SheetTemplateBuilderModal';

export interface CharactersModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
}

export default function CharactersModule({
  campaign,
  locale,
  onSaveCampaign,
}: CharactersModuleProps) {
  const { notify } = useToast();
  const sheets = campaign.characters.sheets;
  const customTemplates = campaign.characters.customTemplates;
  const worldEntities = campaign.worldEntities;
  const allTemplates = useMemo(() => getAllSheetTemplates(customTemplates), [customTemplates]);

  const [activeTab, setActiveTab] = useState<'sheets' | 'world'>('sheets');
  const [selectedId, setSelectedId] = useState<string | null>(sheets[0]?.data.id ?? null);
  const [draft, setDraft] = useState<CharacterSheetData>(() => {
    const firstSheet = sheets[0];
    return firstSheet
      ? structuredClone(firstSheet.data)
      : createBlankCharacterForTemplate(BUILT_IN_SHEET_TEMPLATES[0]!);
  });

  const [newSheetModalOpen, setNewSheetModalOpen] = useState(false);
  const [newSheetTemplateId, setNewSheetTemplateId] = useState<string>('dnd5e');
  const [builderModalOpen, setBuilderModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  const selectedStored = sheets.find((item) => item.data.id === selectedId) ?? null;
  const activeTemplate =
    findSheetTemplate(draft.templateId, customTemplates) ?? BUILT_IN_SHEET_TEMPLATES[0]!;

  function selectSheet(stored: StoredCharacterSheet): void {
    setSelectedId(stored.data.id);
    setDraft(structuredClone(stored.data));
    setActiveTab('sheets');
  }

  function confirmStartNewSheet(): void {
    const tpl = findSheetTemplate(newSheetTemplateId, customTemplates) ?? BUILT_IN_SHEET_TEMPLATES[0]!;
    setSelectedId(null);
    setDraft(createBlankCharacterForTemplate(tpl));
    setActiveTab('sheets');
    setNewSheetModalOpen(false);
  }

  async function persistRoster(params: {
    readonly nextSheets: StoredCharacterSheet[];
    readonly nextCustomTemplates?: SheetTemplate[];
    readonly logEntry: ActionLogEntry;
    readonly syncMeta: {
      id: string;
      name: string;
      templateName: string;
      syncVersion: number;
      securityCode: string;
      mode: 'created' | 'updated' | 'imported' | 'reconciled';
    };
  }): Promise<void> {
    const nextWorld = syncWorldEntitiesFromRoster(params.nextSheets, worldEntities.npcs);
    await onSaveCampaign(
      {
        ...campaign,
        characters: {
          sheets: params.nextSheets,
          customTemplates: params.nextCustomTemplates ?? customTemplates,
        },
        worldEntities: nextWorld,
        actionLog: [params.logEntry, ...campaign.actionLog].slice(0, 500),
      },
      'characters',
    );
    eventBus.emit('character.synced', {
      campaignId: campaign.id,
      characterId: params.syncMeta.id,
      characterName: params.syncMeta.name,
      templateName: params.syncMeta.templateName,
      syncVersion: params.syncMeta.syncVersion,
      securityCode: params.syncMeta.securityCode,
      mode: params.syncMeta.mode,
    });
  }

  async function handleSaveDraft(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    const trimmedName = draft.name.trim();
    if (!trimmedName) {
      notify(pickLocale(locale, 'Ingresa un nombre de personaje.', 'Enter a character name.'), 'error');
      return;
    }

    const previous = selectedStored;
    const saved = saveCharacterWithRotatedCode({
      rawData: {
        ...draft,
        name: trimmedName,
        templateId: activeTemplate.id,
        templateName: activeTemplate.name,
        templateVersion: activeTemplate.version,
      },
      existing: previous,
      action: previous ? 'dm_edit' : 'created',
      note: previous ? 'Actualización del DM en mesa' : 'Creación inicial de ficha',
    });

    const nextSheets = previous
      ? sheets.map((item) => (item.data.id === saved.data.id ? saved : item))
      : [saved, ...sheets];

    await persistRoster({
      nextSheets,
      logEntry: {
        id: `log-${Date.now()}`,
        sourceModule: 'characters',
        action: previous ? 'character.updated' : 'character.created',
        summary: `Ficha "${saved.data.name}" (${saved.data.templateName}) actualizada · Sync #${saved.syncVersion} · Código ${saved.currentSecurityCode}.`,
        impact: 'global',
        timestamp: saved.updatedAt,
      },
      syncMeta: {
        id: saved.data.id,
        name: saved.data.name,
        templateName: saved.data.templateName,
        syncVersion: saved.syncVersion,
        securityCode: saved.currentSecurityCode,
        mode: previous ? 'updated' : 'created',
      },
    });

    setSelectedId(saved.data.id);
    setDraft(structuredClone(saved.data));
    notify(
      pickLocale(
        locale,
        `Ficha guardada · Nuevo código de control: ${saved.currentSecurityCode}.`,
        `Sheet saved · New control code: ${saved.currentSecurityCode}.`,
      ),
      'success',
    );
  }

  async function handleCreateCustomTemplate(template: SheetTemplate): Promise<void> {
    const nextCustomTemplates = [...customTemplates, template];
    const nowIso = new Date().toISOString();
    await onSaveCampaign(
      {
        ...campaign,
        characters: { sheets, customTemplates: nextCustomTemplates },
        actionLog: [
          {
            id: `log-${Date.now()}`,
            sourceModule: 'characters',
            action: 'template.created',
            summary: `Plantilla personalizada "${template.name}" bautizada (${template.attributes.length} atributos, ${template.proficiencies.length} competencias).`,
            impact: 'local',
            timestamp: nowIso,
          },
          ...campaign.actionLog,
        ].slice(0, 500),
      },
      'characters',
    );
    setNewSheetTemplateId(template.id);
    notify(
      pickLocale(
        locale,
        `Plantilla "${template.name}" creada y disponible para nuevas fichas e importaciones.`,
        `Template "${template.name}" created and ready for new sheets and imports.`,
      ),
      'success',
    );
  }

  async function handleApplyImport(
    verification: SheetImportVerification,
    forceOverride: boolean,
  ): Promise<void> {
    if (verification.status === 'incompatible_template' || verification.status === 'target_not_found') {
      return;
    }

    const existing = verification.importMode === 'update' ? verification.targetSheet : null;
    const incomingData: CharacterSheetData = {
      ...verification.envelope.sheet,
      id: existing ? existing.data.id : verification.envelope.sheet.id,
      templateId: verification.expectedTemplate.id,
      templateName: verification.expectedTemplate.name,
      templateVersion: verification.expectedTemplate.version,
    };

    const stored = saveCharacterWithRotatedCode({
      rawData: incomingData,
      existing,
      action: forceOverride ? 'forced_import' : 'verified_import',
      note:
        verification.importMode === 'new'
          ? `Carga inicial de personaje nuevo (${verification.expectedTemplate.name})`
          : forceOverride
            ? `Actualización manual auditada (código recibido: ${verification.receivedSecurityCode})`
            : `Actualización verificada con código ${verification.receivedSecurityCode}`,
    });

    const nextSheets = existing
      ? sheets.map((item) => (item.data.id === stored.data.id ? stored : item))
      : [stored, ...sheets];

    await persistRoster({
      nextSheets,
      logEntry: {
        id: `log-${Date.now()}`,
        sourceModule: 'characters',
        action: forceOverride ? 'character.reconciled' : 'character.imported',
        summary:
          verification.importMode === 'new'
            ? `Personaje nuevo "${stored.data.name}" cargado (${stored.data.templateName}) · Código emitido: ${stored.currentSecurityCode}.`
            : `Ficha "${stored.data.name}" actualizada (${forceOverride ? 'override auditado' : 'código verificado'}) · Nuevo código: ${stored.currentSecurityCode}.`,
        impact: 'global',
        timestamp: stored.updatedAt,
      },
      syncMeta: {
        id: stored.data.id,
        name: stored.data.name,
        templateName: stored.data.templateName,
        syncVersion: stored.syncVersion,
        securityCode: stored.currentSecurityCode,
        mode: forceOverride ? 'reconciled' : 'imported',
      },
    });

    setSelectedId(stored.data.id);
    setDraft(structuredClone(stored.data));
    setActiveTab('sheets');
    notify(
      pickLocale(
        locale,
        `Ficha "${stored.data.name}" cargada · Nuevo código: ${stored.currentSecurityCode}.`,
        `Sheet "${stored.data.name}" loaded · New code: ${stored.currentSecurityCode}.`,
      ),
      'success',
    );
  }

  function handleExportSheet(): void {
    if (!selectedStored) {
      notify(
        pickLocale(
          locale,
          'Guarda primero la ficha para emitir su código de control antes de exportar.',
          'Save the sheet first to issue its control code before exporting.',
        ),
        'info',
      );
      return;
    }

    const tpl =
      findSheetTemplate(selectedStored.data.templateId, customTemplates) ??
      BUILT_IN_SHEET_TEMPLATES[0]!;
    const envelope = buildCharacterSheetEnvelope(selectedStored, tpl);
    const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${selectedStored.data.name.replace(/\s+/g, '_')}_sync${selectedStored.syncVersion}.sheet.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handlePreloadStarterNpcs(): Promise<void> {
    const nowIso = new Date().toISOString();
    const starter = createStarterCampaignNpcs(nowIso);
    const existingNames = new Set(worldEntities.npcs.map((n) => n.name.trim().toLowerCase()));
    const additions = starter.filter((n) => !existingNames.has(n.name.trim().toLowerCase()));
    if (additions.length === 0) return;

    await onSaveCampaign(
      {
        ...campaign,
        worldEntities: {
          ...worldEntities,
          npcs: [...worldEntities.npcs, ...additions].sort((a, b) => a.name.localeCompare(b.name)),
        },
      },
      'characters',
    );
    notify(
      pickLocale(locale, `${additions.length} PNJs base precargados.`, `${additions.length} starter NPCs loaded.`),
      'success',
    );
  }

  function handleProjectPublicSheet(): void {
    if (!draft.name.trim()) return;
    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'document',
      title: draft.name,
      subtitle: `${draft.ancestry} ${draft.classRole} · Nv. ${getSheetLevel(draft)} · ${draft.templateName}`,
      rawBody: draft.publicSummary || 'Sin descripción pública.',
      themeClass: 'texture-clean font-royal',
    });
    notify(
      pickLocale(locale, 'Perfil público proyectado (Notas del DM ocultas).', 'Public profile projected.'),
      'success',
    );
  }

  async function handleCopyCode(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      notify(`Código copiado: ${code}`, 'info');
    } catch {
      notify(code, 'info');
    }
  }

  return (
    <>
      <ToolWorkspaceLayout
        stageClassName="surface-workbench"
        sidebarHeader={
          <div className="space-y-3 px-5 py-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-mono-tech text-[11px] tracking-wider text-[var(--ui-accent)] uppercase">
                  {pickLocale(locale, 'Código DM · Multisistema', 'DM Code · Multi-System')}
                </span>
                <h1 className="font-display text-lg font-bold text-[var(--ui-text)]">
                  {pickLocale(locale, 'Gestor de Fichas', 'Character Sheets')}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setNewSheetModalOpen(true)}
                className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium"
              >
                <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                {pickLocale(locale, 'Nueva', 'New')}
              </button>
            </div>

            <SegmentedTabs
              ariaLabel="Sección del gestor de fichas"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: 'sheets', label: `${pickLocale(locale, 'Fichas', 'Sheets')} (${sheets.length})` },
                { value: 'world', label: `${pickLocale(locale, 'Red PNJs', 'NPC Web')} (${worldEntities.npcs.length})` },
              ]}
            />
          </div>
        }
        sidebarBody={
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setBuilderModalOpen(true)}
              className="btn-slate flex w-full items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-medium"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--ui-accent)]" strokeWidth={1.75} />
              {pickLocale(
                locale,
                `Plantillas custom (${customTemplates.length})`,
                `Custom templates (${customTemplates.length})`,
              )}
            </button>

            {sheets.length === 0 ? (
              <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">
                {pickLocale(
                  locale,
                  'Crea una ficha (D&D 5e, PF2e, Narrativo o Custom bautizada) o importa un .sheet.json validado.',
                  'Create a sheet (5e, PF2e, Narrative, or Custom) or import a validated .sheet.json.',
                )}
              </p>
            ) : (
              <ul className="space-y-2">
                {sheets.map((stored) => {
                  const isSelected = selectedId === stored.data.id;
                  return (
                    <li key={stored.data.id}>
                      <button
                        type="button"
                        onClick={() => selectSheet(stored)}
                        className={`w-full rounded border px-3 py-2.5 text-left transition-colors duration-250 ${
                          isSelected
                            ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)] text-[var(--ui-text)]'
                            : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)] hover:border-[var(--ui-border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-[var(--ui-text)]">
                            {stored.data.name}
                          </span>
                          <span className="font-mono-tech shrink-0 text-[10px] text-[var(--ui-accent)]">
                            Sync #{stored.syncVersion}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-[var(--ui-text-secondary)]">
                          {stored.data.classRole || 'Aventurero'} · Nv. {getSheetLevel(stored.data)} · {stored.data.templateName}
                        </div>
                        <div className="font-mono-tech mt-1 truncate text-[10px] text-[var(--ui-text-muted)]">
                          {stored.currentSecurityCode}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        }
        sidebarFooter={
          <div className="grid grid-cols-2 gap-2 p-3.5">
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="btn-slate inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-medium"
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Importar (.sheet)', 'Import (.sheet)')}
            </button>
            <button
              type="button"
              onClick={handleExportSheet}
              className="btn-brass inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Exportar con código', 'Export coded')}
            </button>
          </div>
        }
        stageContent={
          <div key={activeTab} className="animate-panel-reveal p-6 lg:p-8">
            {activeTab === 'world' ? (
              <div className="mx-auto max-w-4xl space-y-5">
                <header className="surface-raised rounded-md p-5">
                  <div className="flex items-center gap-2 text-[var(--ui-accent)]">
                    <Users className="h-4 w-4" strokeWidth={1.75} />
                    <span className="font-mono-tech text-xs uppercase">
                      {pickLocale(locale, 'Sincronizado con Caras en la Multitud', 'Synced with Faces in the Crowd')}
                    </span>
                  </div>
                  <h2 className="font-display mt-1 text-xl font-bold text-[var(--ui-text)]">
                    {pickLocale(locale, 'Red de PNJs y Vínculos de Campaña', 'Campaign NPC & Relationship Web')}
                  </h2>
                </header>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {worldEntities.npcs.map((npc) => {
                    const rels = worldEntities.relationships.filter(
                      (rel) =>
                        rel.toNpcId === npc.id ||
                        rel.toEntityName.toLowerCase() === npc.name.toLowerCase(),
                    );
                    return (
                      <article key={npc.id} className="surface-raised rounded-md p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-sm font-bold text-[var(--ui-text)]">
                              {npc.name}
                            </h3>
                            <p className="text-xs text-[var(--ui-accent)]">
                              {[npc.role, npc.faction].filter(Boolean).join(' · ') || 'Entidad de campaña'}
                            </p>
                            <p className="text-[11px] text-[var(--ui-text-muted)]">
                              {[npc.kingdom, npc.domain, npc.location].filter(Boolean).join(' / ')}
                            </p>
                          </div>
                          <span className="font-mono-tech rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-2 py-0.5 text-[10px] text-[var(--ui-text-muted)]">
                            {npc.linkedCharacterIds.length} PJ
                          </span>
                        </div>
                        {rels.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--ui-border)] pt-2.5">
                            {rels.map((rel) => (
                              <span
                                key={rel.id}
                                className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2 py-0.5 text-[11px] text-[var(--ui-text-secondary)]"
                              >
                                {rel.fromCharacterName} → {RELATION_LABELS[rel.kind][locale]}
                              </span>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            ) : (
              <CharacterSheetEditor
                draft={draft}
                template={activeTemplate}
                stored={selectedStored}
                availableNpcs={worldEntities.npcs}
                locale={locale}
                onChangeDraft={setDraft}
                onSave={(e) => void handleSaveDraft(e)}
                onCopyCode={(code) => void handleCopyCode(code)}
                onOpenHistory={() => setHistoryModalOpen(true)}
                onProjectPublic={handleProjectPublicSheet}
                onPreloadStarterNpcs={() => void handlePreloadStarterNpcs()}
              />
            )}
          </div>
        }
      />

      {/* New Character Modal (choose template) */}
      <Modal
        open={newSheetModalOpen}
        size="sm"
        title={pickLocale(locale, 'Nueva Ficha de Personaje', 'New Character Sheet')}
        subtitle={pickLocale(
          locale,
          'Elige el sistema o una plantilla personalizada bautizada.',
          'Choose a built-in RPG system or a named custom template.',
        )}
        onClose={() => setNewSheetModalOpen(false)}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            {allTemplates.map((tpl) => (
              <label
                key={tpl.id}
                className={`flex cursor-pointer items-start gap-2.5 rounded border p-3 text-xs transition-colors ${
                  newSheetTemplateId === tpl.id
                    ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)]'
                    : 'border-[var(--ui-border)] bg-[var(--ui-input)]'
                }`}
              >
                <input
                  type="radio"
                  name="new-sheet-tpl"
                  checked={newSheetTemplateId === tpl.id}
                  onChange={() => setNewSheetTemplateId(tpl.id)}
                  className="mt-0.5"
                />
                <div>
                  <span className="font-semibold text-[var(--ui-text)]">{tpl.name}</span>
                  <span className="ml-1.5 font-mono-tech text-[10px] text-[var(--ui-accent)]">
                    {tpl.isBuiltIn ? 'OFICIAL' : 'CUSTOM'}
                  </span>
                  <p className="mt-0.5 text-[11px] text-[var(--ui-text-secondary)]">
                    {tpl.description || `${tpl.attributes.length} atributos · ${tpl.proficiencies.length} competencias`}
                  </p>
                </div>
              </label>
            ))}
          </div>

          <div className="flex justify-between gap-2 border-t border-[var(--ui-border)] pt-3">
            <button
              type="button"
              onClick={() => {
                setNewSheetModalOpen(false);
                setBuilderModalOpen(true);
              }}
              className="btn-slate rounded px-3 py-1.5 text-xs"
            >
              + Crear plantilla custom
            </button>
            <button
              type="button"
              onClick={confirmStartNewSheet}
              className="btn-brass rounded px-4 py-1.5 text-xs font-semibold"
            >
              Crear ficha
            </button>
          </div>
        </div>
      </Modal>

      <SheetTemplateBuilderModal
        open={builderModalOpen}
        locale={locale}
        existingCustomTemplates={customTemplates}
        onClose={() => setBuilderModalOpen(false)}
        onCreateTemplate={handleCreateCustomTemplate}
      />

      <SheetImportModal
        open={importModalOpen}
        locale={locale}
        existingSheets={sheets}
        customTemplates={customTemplates}
        defaultTargetId={selectedId}
        onClose={() => setImportModalOpen(false)}
        onApplyImport={handleApplyImport}
      />

      <Modal
        open={historyModalOpen && Boolean(selectedStored)}
        size="md"
        title={`Historial de Códigos · ${selectedStored?.data.name ?? ''}`}
        subtitle="Registro de códigos de verificación previo → actual emitidos por el DM."
        onClose={() => setHistoryModalOpen(false)}
      >
        <div className="space-y-2.5">
          {selectedStored?.codeHistory.map((entry) => (
            <div
              key={`${entry.syncVersion}-${entry.issuedCode}`}
              className="surface-recessed rounded p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech font-semibold text-[var(--ui-accent)]">
                  Sync #{entry.syncVersion} · {entry.action}
                </span>
                <span className="font-mono-tech text-[11px] text-[var(--ui-text-muted)]">
                  {new Date(entry.updatedAt).toLocaleString()}
                </span>
              </div>
              <p className="mt-1 text-[var(--ui-text-secondary)]">{entry.note}</p>
              <div className="font-mono-tech mt-1.5 text-[11px] text-[var(--ui-text-muted)]">
                Previo: {entry.previousCode ?? 'INICIAL'} → Emitido: {entry.issuedCode}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
