import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  History,
  Link2,
  MonitorPlay,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ActionLogEntry, Campaign } from '@core/campaign/schemas';
import {
  buildSignedEnvelope,
  formatShortHashCode,
  sealCharacterSheet,
  syncWorldEntitiesFromRoster,
  verifyImportedSheetEnvelope,
  type CharacterLink,
  type CharacterSheetData,
  type RelationshipKind,
  type SheetImportVerification,
  type StoredCharacterSheet,
} from '@core/characters/sheetIntegrity';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { Modal } from '@shared/ui/Modal';
import { SegmentedTabs } from '@shared/ui/SegmentedTabs';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';

export interface CharactersModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
}

const RELATION_LABELS: Record<RelationshipKind, { es: string; en: string }> = {
  ally: { es: 'Aliado', en: 'Ally' },
  rival: { es: 'Rival', en: 'Rival' },
  mentor: { es: 'Mentor', en: 'Mentor' },
  family: { es: 'Familia', en: 'Family' },
  patron: { es: 'Patrón', en: 'Patron' },
  debt: { es: 'Deuda', en: 'Debt' },
  faction: { es: 'Facción', en: 'Faction' },
};

function createBlankSheetDraft(): CharacterSheetData {
  return {
    id: `pc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    playerName: '',
    system: 'dnd5e',
    ancestry: '',
    classRole: '',
    level: 1,
    armorClass: 13,
    maxHp: 12,
    hometown: '',
    faction: '',
    publicSummary: '',
    dmNotes: '',
    links: [],
    stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  };
}

export default function CharactersModule({
  campaign,
  locale,
  onSaveCampaign,
}: CharactersModuleProps) {
  const { notify } = useToast();
  const sheets = campaign.characters.sheets;
  const worldEntities = campaign.worldEntities;

  const [activeTab, setActiveTab] = useState<'sheets' | 'world'>('sheets');
  const [selectedId, setSelectedId] = useState<string | null>(sheets[0]?.data.id ?? null);
  const [draft, setDraft] = useState<CharacterSheetData>(() =>
    sheets[0] ? structuredClone(sheets[0].data) : createBlankSheetDraft(),
  );
  const [newLinkName, setNewLinkName] = useState('');
  const [newLinkRole, setNewLinkRole] = useState('');
  const [newLinkFaction, setNewLinkFaction] = useState('');
  const [newLinkLocation, setNewLinkLocation] = useState('');
  const [newLinkKind, setNewLinkKind] = useState<RelationshipKind>('ally');
  const [newLinkNotes, setNewLinkNotes] = useState('');

  const [importAudit, setImportAudit] = useState<SheetImportVerification | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  const selectedStored = sheets.find((item) => item.data.id === selectedId) ?? null;

  function selectSheet(stored: StoredCharacterSheet): void {
    setSelectedId(stored.data.id);
    setDraft(structuredClone(stored.data));
    setActiveTab('sheets');
  }

  function startNewSheet(): void {
    setSelectedId(null);
    setDraft(createBlankSheetDraft());
    setActiveTab('sheets');
  }

  async function persistRoster(
    nextSheets: StoredCharacterSheet[],
    logEntry: ActionLogEntry,
    syncMeta: {
      id: string;
      name: string;
      revision: number;
      hash: string;
      mode: 'created' | 'updated' | 'imported' | 'reconciled';
    },
  ): Promise<void> {
    const nextWorld = syncWorldEntitiesFromRoster(nextSheets, worldEntities.npcs);
    await onSaveCampaign(
      {
        ...campaign,
        characters: { sheets: nextSheets },
        worldEntities: nextWorld,
        actionLog: [logEntry, ...campaign.actionLog].slice(0, 500),
      },
      'characters',
    );
    eventBus.emit('character.synced', {
      campaignId: campaign.id,
      characterId: syncMeta.id,
      characterName: syncMeta.name,
      revision: syncMeta.revision,
      currentHash: syncMeta.hash,
      mode: syncMeta.mode,
    });
  }

  async function handleSaveDraft(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!draft.name.trim()) {
      notify(pickLocale(locale, 'Ingresa un nombre de personaje.', 'Enter a character name.'), 'error');
      return;
    }

    const previous = selectedStored;
    const sealed = await sealCharacterSheet(
      { ...draft, name: draft.name.trim() },
      previous,
      previous ? 'Edición del DM en mesa' : 'Creación inicial de ficha',
    );

    const nextSheets = previous
      ? sheets.map((item) => (item.data.id === sealed.data.id ? sealed : item))
      : [sealed, ...sheets];

    await persistRoster(
      nextSheets,
      {
        id: `log-${Date.now()}`,
        sourceModule: 'characters',
        action: previous ? 'character.updated' : 'character.created',
        summary: `Ficha "${sealed.data.name}" sellada (Rev #${sealed.revision} · ${formatShortHashCode(sealed.currentHash)}).`,
        impact: 'global',
        timestamp: sealed.updatedAt,
      },
      {
        id: sealed.data.id,
        name: sealed.data.name,
        revision: sealed.revision,
        hash: sealed.currentHash,
        mode: previous ? 'updated' : 'created',
      },
    );

    setSelectedId(sealed.data.id);
    setDraft(structuredClone(sealed.data));
    notify(
      pickLocale(
        locale,
        `Ficha sellada · Rev #${sealed.revision} (${formatShortHashCode(sealed.currentHash)}) y sincronizada con la campaña.`,
        `Sheet sealed · Rev #${sealed.revision} (${formatShortHashCode(sealed.currentHash)}) and synced to campaign.`,
      ),
      'success',
    );
  }

  function handleAddLink(): void {
    const trimmed = newLinkName.trim();
    if (!trimmed) return;
    const link: CharacterLink = {
      id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      entityName: trimmed,
      role: newLinkRole.trim(),
      faction: newLinkFaction.trim(),
      location: newLinkLocation.trim(),
      relationKind: newLinkKind,
      notes: newLinkNotes.trim(),
    };
    setDraft((prev) => ({ ...prev, links: [...prev.links, link] }));
    setNewLinkName('');
    setNewLinkRole('');
    setNewLinkFaction('');
    setNewLinkLocation('');
    setNewLinkNotes('');
  }

  function handleExportSignedSheet(): void {
    if (!selectedStored) {
      notify(pickLocale(locale, 'Guarda primero la ficha para generar su código de seguridad.', 'Save the sheet first to seal its hash.'), 'info');
      return;
    }
    const envelope = buildSignedEnvelope(selectedStored);
    const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${selectedStored.data.name.replace(/\s+/g, '_')}_rev${selectedStored.revision}.sheet.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileImport(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      const verification = await verifyImportedSheetEnvelope(await file.text(), sheets);
      setImportAudit(verification);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Archivo .sheet.json inválido.', 'error');
    }
  }

  async function applyVerifiedImport(forceReconcile: boolean): Promise<void> {
    if (!importAudit || importAudit.status === 'tampered') return;
    const { envelope, existingSheet } = importAudit;
    const nowIso = new Date().toISOString();

    const stored: StoredCharacterSheet = forceReconcile
      ? await sealCharacterSheet(
          envelope.sheet,
          existingSheet,
          `Reconciliación manual auditada desde Rev #${envelope.revision}`,
        )
      : {
          data: envelope.sheet,
          revision: envelope.revision,
          previousHash: envelope.previousHash,
          currentHash: envelope.currentHash,
          hashHistory: [
            {
              revision: envelope.revision,
              previousHash: envelope.previousHash,
              currentHash: envelope.currentHash,
              updatedAt: nowIso,
              note: 'Importación con cadena de hash verificada',
            },
            ...(existingSheet?.hashHistory ?? []),
          ].slice(0, 100),
          updatedAt: nowIso,
        };

    const nextSheets = existingSheet
      ? sheets.map((item) => (item.data.id === stored.data.id ? stored : item))
      : [stored, ...sheets];

    await persistRoster(
      nextSheets,
      {
        id: `log-${Date.now()}`,
        sourceModule: 'characters',
        action: forceReconcile ? 'character.reconciled' : 'character.imported',
        summary: forceReconcile
          ? `Reconciliación manual de "${stored.data.name}" → Rev #${stored.revision} (${formatShortHashCode(stored.currentHash)}).`
          : `Ficha "${stored.data.name}" importada con integridad verificada (Rev #${stored.revision}).`,
        impact: 'global',
        timestamp: nowIso,
      },
      {
        id: stored.data.id,
        name: stored.data.name,
        revision: stored.revision,
        hash: stored.currentHash,
        mode: forceReconcile ? 'reconciled' : 'imported',
      },
    );

    setImportAudit(null);
    setSelectedId(stored.data.id);
    setDraft(structuredClone(stored.data));
    notify(
      pickLocale(
        locale,
        'Ficha aplicada y sincronizada con los PNJs y relaciones de la campaña.',
        'Sheet applied and synced to campaign NPCs and relationships.',
      ),
      'success',
    );
  }

  function handleProjectPublicSheet(): void {
    if (!draft.name.trim()) return;
    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'document',
      title: draft.name,
      subtitle: `${draft.ancestry} ${draft.classRole} · Nv. ${draft.level} · ${draft.hometown}`,
      rawBody: draft.publicSummary || 'Sin descripción pública.',
      themeClass: 'texture-clean font-royal',
    });
    notify(
      pickLocale(locale, 'Perfil público proyectado (Notas del DM ocultas).', 'Public profile projected.'),
      'success',
    );
  }

  async function copyHash(code: string): Promise<void> {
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
                  {pickLocale(locale, 'Integridad SHA-256 · Campaña', 'SHA-256 Integrity · Campaign')}
                </span>
                <h1 className="font-display text-lg font-bold text-[var(--ui-text)]">
                  {pickLocale(locale, 'Gestor de Fichas', 'Character Sheets')}
                </h1>
              </div>
              <button
                type="button"
                onClick={startNewSheet}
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
            {sheets.length === 0 ? (
              <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">
                {pickLocale(
                  locale,
                  'Crea una ficha o importa un archivo .sheet.json firmado para alimentar el registro general de tu campaña.',
                  'Create a sheet or import a signed .sheet.json file to feed your campaign registry.',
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
                            Rev #{stored.revision}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--ui-text-secondary)]">
                          {stored.data.classRole || 'Aventurero'} · Nv. {stored.data.level}
                        </div>
                        <div className="font-mono-tech mt-1 truncate text-[10px] text-[var(--ui-text-muted)]">
                          {formatShortHashCode(stored.currentHash)}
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
            <label className="btn-slate flex cursor-pointer items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-medium">
              <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Importar (.sheet)', 'Import (.sheet)')}
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  void handleFileImport(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={handleExportSignedSheet}
              className="btn-brass inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Exportar sellada', 'Export signed')}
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
                      {pickLocale(locale, 'Fuente compartida para toda la suite', 'Shared across all suite tools')}
                    </span>
                  </div>
                  <h2 className="font-display mt-1 text-xl font-bold text-[var(--ui-text)]">
                    {pickLocale(locale, 'Registro General de PNJs y Relaciones', 'Campaign NPC & Relationship Registry')}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--ui-text-secondary)]">
                    {pickLocale(
                      locale,
                      'Se actualiza automáticamente al sellar o importar fichas. Ya está conectado con Susurros de Taberna y alimentará las herramientas de Oleadas 2–3.',
                      'Auto-synced whenever sheets are sealed or imported. Connected to Tavern Whispers and future Wave 2–3 tools.',
                    )}
                  </p>
                </header>

                {worldEntities.npcs.length === 0 ? (
                  <div className="surface-raised rounded-md p-8 text-center text-xs text-[var(--ui-text-muted)]">
                    {pickLocale(
                      locale,
                      'Añade PNJs o vínculos en una ficha de personaje para poblar automáticamente la red de campaña.',
                      'Add NPCs or links inside any character sheet to populate the campaign web automatically.',
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {worldEntities.npcs.map((npc) => {
                      const rels = worldEntities.relationships.filter(
                        (rel) => rel.toEntityName.toLowerCase() === npc.name.toLowerCase(),
                      );
                      return (
                        <article key={npc.id} className="surface-raised rounded-md p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-display text-sm font-bold text-[var(--ui-text)]">
                                {npc.name}
                              </h3>
                              <p className="text-xs text-[var(--ui-accent)]">
                                {[npc.role, npc.faction, npc.location].filter(Boolean).join(' · ') || 'Entidad de campaña'}
                              </p>
                            </div>
                            <span className="font-mono-tech rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-2 py-0.5 text-[10px] text-[var(--ui-text-muted)]">
                              {npc.linkedCharacterIds.length} PJ
                            </span>
                          </div>
                          {npc.notes && (
                            <p className="mt-2 text-xs text-[var(--ui-text-secondary)]">{npc.notes}</p>
                          )}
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
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={(e) => void handleSaveDraft(e)} className="mx-auto max-w-4xl space-y-5">
                {/* Cryptographic Previous / Current Hash Chain Strip */}
                <section className="surface-raised rounded-md p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[var(--ui-success)]" strokeWidth={1.75} />
                      <span className="text-xs font-semibold text-[var(--ui-text)]">
                        {pickLocale(locale, 'Cadena de Integridad (Hash Previo → Posterior)', 'Integrity Chain (Previous → Current Hash)')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedStored && (
                        <button
                          type="button"
                          onClick={() => setHistoryModalOpen(true)}
                          className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px]"
                        >
                          <History className="h-3.5 w-3.5" strokeWidth={1.75} />
                          Rev #{selectedStored.revision} ({selectedStored.hashHistory.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleProjectPublicSheet}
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
                        <span className="block font-mono-tech text-[10px] text-[var(--ui-text-muted)] uppercase">
                          Código previo (previousHash)
                        </span>
                        <span className="font-mono-tech text-xs text-[var(--ui-text-secondary)]">
                          {selectedStored ? formatShortHashCode(selectedStored.previousHash) : 'SIN SELLAR'}
                        </span>
                      </div>
                      {selectedStored?.previousHash && (
                        <button
                          type="button"
                          onClick={() => void copyHash(formatShortHashCode(selectedStored.previousHash))}
                          className="text-[var(--ui-text-muted)] hover:text-[var(--ui-accent)]"
                          aria-label="Copiar código previo"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="surface-recessed flex items-center justify-between rounded px-3 py-2">
                      <div>
                        <span className="block font-mono-tech text-[10px] text-[var(--ui-accent)] uppercase">
                          Código actual (currentHash)
                        </span>
                        <span className="font-mono-tech text-xs font-semibold text-[var(--ui-text)]">
                          {selectedStored ? formatShortHashCode(selectedStored.currentHash) : 'PENDIENTE DE GUARDAR'}
                        </span>
                      </div>
                      {selectedStored && (
                        <button
                          type="button"
                          onClick={() => void copyHash(formatShortHashCode(selectedStored.currentHash))}
                          className="text-[var(--ui-text-muted)] hover:text-[var(--ui-accent)]"
                          aria-label="Copiar código actual"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                {/* Identity & Core Stats */}
                <section className="surface-raised space-y-4 rounded-md p-5">
                  <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
                    {pickLocale(locale, 'Datos del Personaje', 'Character Profile')}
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
                        onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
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
                        onChange={(e) => setDraft((p) => ({ ...p, playerName: e.target.value }))}
                        placeholder="Nombre en mesa"
                        className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pc-class" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                        Clase / Rol
                      </label>
                      <input
                        id="pc-class"
                        type="text"
                        value={draft.classRole}
                        onChange={(e) => setDraft((p) => ({ ...p, classRole: e.target.value }))}
                        placeholder="Ej: Pícara / Exploradora"
                        className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                    <div>
                      <label htmlFor="pc-ancestry" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                        Linaje / Especie
                      </label>
                      <input
                        id="pc-ancestry"
                        type="text"
                        value={draft.ancestry}
                        onChange={(e) => setDraft((p) => ({ ...p, ancestry: e.target.value }))}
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
                        onChange={(e) => setDraft((p) => ({ ...p, hometown: e.target.value }))}
                        className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pc-level" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                        Nivel
                      </label>
                      <input
                        id="pc-level"
                        type="number"
                        min={1}
                        max={30}
                        value={draft.level}
                        onChange={(e) => setDraft((p) => ({ ...p, level: Number(e.target.value) || 1 }))}
                        className="surface-recessed font-mono-tech w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pc-ac" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                        CA
                      </label>
                      <input
                        id="pc-ac"
                        type="number"
                        min={1}
                        max={50}
                        value={draft.armorClass}
                        onChange={(e) => setDraft((p) => ({ ...p, armorClass: Number(e.target.value) || 10 }))}
                        className="surface-recessed font-mono-tech w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pc-hp" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                        PG Máx.
                      </label>
                      <input
                        id="pc-hp"
                        type="number"
                        min={1}
                        max={9999}
                        value={draft.maxHp}
                        onChange={(e) => setDraft((p) => ({ ...p, maxHp: Number(e.target.value) || 10 }))}
                        className="surface-recessed font-mono-tech w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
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
                        onChange={(e) => setDraft((p) => ({ ...p, publicSummary: e.target.value }))}
                        className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="pc-dm" className="mb-1 block text-xs text-[var(--ui-accent)]">
                        Notas privadas del DM (nunca proyectadas)
                      </label>
                      <textarea
                        id="pc-dm"
                        rows={3}
                        value={draft.dmNotes}
                        onChange={(e) => setDraft((p) => ({ ...p, dmNotes: e.target.value }))}
                        className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
                      />
                    </div>
                  </div>
                </section>

                {/* Linked Important NPCs, Roles & Relationships */}
                <section className="surface-raised space-y-3 rounded-md p-5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[var(--ui-text)]">
                      <Link2 className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
                      {pickLocale(locale, 'PNJs Importantes, Roles y Relaciones', 'Important NPCs, Roles & Relationships')}
                    </span>
                    <span className="font-mono-tech text-xs text-[var(--ui-text-muted)]">
                      {draft.links.length} vínculos
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2 md:grid-cols-5">
                    <input
                      type="text"
                      value={newLinkName}
                      onChange={(e) => setNewLinkName(e.target.value)}
                      placeholder="Nombre PNJ *"
                      className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                    />
                    <input
                      type="text"
                      value={newLinkRole}
                      onChange={(e) => setNewLinkRole(e.target.value)}
                      placeholder="Rol (ej. Capitán)"
                      className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                    />
                    <input
                      type="text"
                      value={newLinkFaction}
                      onChange={(e) => setNewLinkFaction(e.target.value)}
                      placeholder="Facción"
                      className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                    />
                    <input
                      type="text"
                      value={newLinkLocation}
                      onChange={(e) => setNewLinkLocation(e.target.value)}
                      placeholder="Lugar"
                      className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                    />
                    <select
                      aria-label="Tipo de relación"
                      value={newLinkKind}
                      onChange={(e) => setNewLinkKind(e.target.value as RelationshipKind)}
                      className="surface-recessed rounded px-2 py-1.5 text-xs text-[var(--ui-text)]"
                    >
                      {(Object.keys(RELATION_LABELS) as RelationshipKind[]).map((key) => (
                        <option key={key} value={key}>
                          {RELATION_LABELS[key][locale]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newLinkNotes}
                      onChange={(e) => setNewLinkNotes(e.target.value)}
                      placeholder="Contexto de la relación (ej. Le debe un favor tras el asedio)..."
                      className="surface-recessed flex-1 rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                    />
                    <button
                      type="button"
                      onClick={handleAddLink}
                      className="btn-slate inline-flex items-center gap-1 rounded px-3 py-1.5 text-xs font-semibold"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Vincular
                    </button>
                  </div>

                  {draft.links.length > 0 && (
                    <ul className="surface-recessed divide-y divide-[var(--ui-border)] rounded">
                      {draft.links.map((link) => (
                        <li key={link.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                          <div>
                            <span className="font-semibold text-[var(--ui-text)]">{link.entityName}</span>
                            <span className="ml-2 text-[var(--ui-accent)]">
                              [{RELATION_LABELS[link.relationKind][locale]}]
                            </span>
                            <span className="ml-2 text-[var(--ui-text-muted)]">
                              {[link.role, link.faction, link.location].filter(Boolean).join(' · ')}
                            </span>
                            {link.notes && (
                              <p className="mt-0.5 text-[11px] text-[var(--ui-text-secondary)]">
                                {link.notes}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((p) => ({
                                ...p,
                                links: p.links.filter((item) => item.id !== link.id),
                              }))
                            }
                            className="text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
                            aria-label={`Quitar vínculo con ${link.entityName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="btn-brass rounded px-5 py-2.5 text-xs font-semibold tracking-wide uppercase"
                  >
                    {selectedStored
                      ? pickLocale(locale, 'Sellar nueva revisión y sincronizar campaña', 'Seal next revision & sync campaign')
                      : pickLocale(locale, 'Crear ficha (Rev #1) y sincronizar', 'Create sheet (Rev #1) & sync')}
                  </button>
                </div>
              </form>
            )}
          </div>
        }
      />

      {/* Hash Chain Import Verification Modal */}
      <Modal
        open={importAudit !== null}
        title={pickLocale(locale, 'Auditoría de Integridad de Ficha', 'Sheet Integrity Audit')}
        subtitle={importAudit ? `${importAudit.envelope.sheet.name} · Rev #${importAudit.envelope.revision}` : undefined}
        size="md"
        onClose={() => setImportAudit(null)}
        footer={
          importAudit ? (
            <>
              <button
                type="button"
                onClick={() => setImportAudit(null)}
                className="btn-slate rounded px-3.5 py-1.5 text-xs"
              >
                Cancelar
              </button>
              {(importAudit.status === 'valid_new' || importAudit.status === 'valid_update') && (
                <button
                  type="button"
                  onClick={() => void applyVerifiedImport(false)}
                  className="btn-brass rounded px-4 py-1.5 text-xs font-semibold"
                >
                  Aplicar y sincronizar campaña
                </button>
              )}
              {(importAudit.status === 'chain_mismatch' || importAudit.status === 'untracked_revision') && (
                <button
                  type="button"
                  onClick={() => void applyVerifiedImport(true)}
                  className="rounded border border-[var(--ui-danger)] bg-[var(--ui-danger)]/15 px-4 py-1.5 text-xs font-semibold text-[var(--ui-danger)] hover:bg-[var(--ui-danger)] hover:text-white"
                >
                  Reconciliar manualmente (auditado)
                </button>
              )}
            </>
          ) : undefined
        }
      >
        {importAudit && (
          <div className="space-y-4 text-xs">
            <div className="surface-recessed flex items-start gap-3 rounded p-3.5">
              {importAudit.status === 'tampered' ? (
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ui-danger)]" />
              ) : importAudit.status === 'chain_mismatch' || importAudit.status === 'untracked_revision' ? (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ui-accent)]" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ui-success)]" />
              )}
              <div>
                <p className="font-semibold text-[var(--ui-text)]">{importAudit.reason}</p>
                {importAudit.status === 'tampered' && (
                  <p className="mt-1 text-[var(--ui-danger)]">
                    Importación bloqueada por política ISO/IEC 27001: el contenido fue modificado fuera de la cadena firmada.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 font-mono-tech">
              <div className="surface-recessed rounded p-3">
                <span className="block text-[10px] text-[var(--ui-text-muted)] uppercase">
                  Hash previo esperado (DM)
                </span>
                <span className="text-xs text-[var(--ui-text)]">
                  {formatShortHashCode(importAudit.expectedPreviousHash)}
                </span>
              </div>
              <div className="surface-recessed rounded p-3">
                <span className="block text-[10px] text-[var(--ui-text-muted)] uppercase">
                  Hash previo del archivo
                </span>
                <span className="text-xs text-[var(--ui-text)]">
                  {formatShortHashCode(importAudit.envelope.previousHash)}
                </span>
              </div>
              <div className="surface-recessed rounded p-3">
                <span className="block text-[10px] text-[var(--ui-text-muted)] uppercase">
                  Hash posterior del archivo
                </span>
                <span className="text-xs text-[var(--ui-accent)]">
                  {formatShortHashCode(importAudit.envelope.currentHash)}
                </span>
              </div>
              <div className="surface-recessed rounded p-3">
                <span className="block text-[10px] text-[var(--ui-text-muted)] uppercase">
                  Hash recalculado (SHA-256)
                </span>
                <span className="text-xs text-[var(--ui-text)]">
                  {formatShortHashCode(importAudit.recomputedHash)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Revision History Modal */}
      <Modal
        open={historyModalOpen && selectedStored !== null}
        title={selectedStored ? `Historial de Hash · ${selectedStored.data.name}` : ''}
        size="md"
        onClose={() => setHistoryModalOpen(false)}
      >
        {selectedStored && (
          <ul className="divide-y divide-[var(--ui-border)] font-mono-tech text-xs">
            {selectedStored.hashHistory.map((entry) => (
              <li key={`${entry.revision}-${entry.currentHash}`} className="py-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--ui-accent)]">Rev #{entry.revision}</span>
                  <span className="text-[10px] text-[var(--ui-text-muted)]">
                    {entry.updatedAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-[var(--ui-text-secondary)]">
                  {formatShortHashCode(entry.previousHash)} → {formatShortHashCode(entry.currentHash)}
                </div>
                {entry.note && <p className="mt-0.5 font-sans text-xs text-[var(--ui-text-muted)]">{entry.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </>
  );
}
