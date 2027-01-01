import { useMemo, useState } from 'react';
import { Download, Filter, Plus, Search, Users } from 'lucide-react';
import type { ActionLogEntry, Campaign, EditorialDraft } from '@core/campaign/schemas';
import {
  createStarterCampaignNpcs,
  extractNpcFacets,
  filterWorldNpcs,
  type NpcDisposition,
  type WorldNpcEntity,
} from '@core/characters/npcRegistry';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';
import { NpcDetailForm, createBlankNpcDraft, toNpcDraft, type NpcDraft } from './NpcDetailForm';

export interface NpcsModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
  readonly onQueueDraft: (draft: Omit<EditorialDraft, 'id' | 'createdAt'>) => Promise<void>;
}

const DISPOSITION_STYLE: Record<NpcDisposition, string> = {
  ally: 'text-[var(--ui-success)]',
  neutral: 'text-[var(--ui-text-secondary)]',
  hostile: 'text-[var(--ui-danger)]',
  unknown: 'text-[var(--ui-text-muted)]',
};

function hasNpcFiltersActive(
  query: string,
  kingdom: string,
  domain: string,
  faction: string,
  disposition: NpcDisposition | 'all',
): boolean {
  return (
    Boolean(query.trim()) ||
    kingdom !== 'all' ||
    domain !== 'all' ||
    faction !== 'all' ||
    disposition !== 'all'
  );
}

export default function NpcsModule({
  campaign,
  locale,
  onSaveCampaign,
  onQueueDraft,
}: NpcsModuleProps) {
  const { notify } = useToast();
  const npcs = campaign.worldEntities.npcs;
  const relationships = campaign.worldEntities.relationships;

  const [query, setQuery] = useState('');
  const [kingdomFilter, setKingdomFilter] = useState('all');
  const [domainFilter, setDomainFilter] = useState('all');
  const [factionFilter, setFactionFilter] = useState('all');
  const [dispositionFilter, setDispositionFilter] = useState<NpcDisposition | 'all'>('all');

  const [selectedId, setSelectedId] = useState<string | null>(npcs[0]?.id ?? null);
  const [draft, setDraft] = useState<NpcDraft>(() => {
    const firstNpc = npcs[0];
    return firstNpc ? toNpcDraft(firstNpc) : createBlankNpcDraft();
  });
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const facets = useMemo(() => extractNpcFacets(npcs), [npcs]);
  const filteredNpcs = useMemo(
    () =>
      filterWorldNpcs(npcs, {
        query,
        kingdom: kingdomFilter,
        domain: domainFilter,
        faction: factionFilter,
        disposition: dispositionFilter,
      }),
    [npcs, query, kingdomFilter, domainFilter, factionFilter, dispositionFilter],
  );

  const selectedNpc = npcs.find((item) => item.id === selectedId) ?? null;
  const linkedRelations = useMemo(
    () =>
      selectedNpc
        ? relationships.filter(
            (rel) =>
              rel.toNpcId === selectedNpc.id ||
              rel.toEntityName.toLowerCase() === selectedNpc.name.toLowerCase(),
          )
        : [],
    [relationships, selectedNpc],
  );

  function selectNpc(npc: WorldNpcEntity): void {
    setSelectedId(npc.id);
    setDraft(toNpcDraft(npc));
  }

  function startNewNpc(): void {
    setSelectedId(null);
    setDraft(createBlankNpcDraft());
  }

  async function persistNpcs(
    nextNpcs: WorldNpcEntity[],
    logEntry: ActionLogEntry,
    eventMeta: {
      npcId: string;
      npcName: string;
      faction: string;
      kingdom: string;
      domain: string;
      action: 'created' | 'updated' | 'deleted' | 'preloaded';
    },
  ): Promise<void> {
    const sorted = [...nextNpcs].sort((a, b) => a.name.localeCompare(b.name));
    await onSaveCampaign(
      {
        ...campaign,
        worldEntities: { ...campaign.worldEntities, npcs: sorted },
        actionLog: [logEntry, ...campaign.actionLog].slice(0, 500),
      },
      'npcs',
    );
    eventBus.emit('npc.updated', {
      campaignId: campaign.id,
      ...eventMeta,
    });
  }

  async function handleSaveNpc(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    const trimmedName = draft.name.trim();
    if (!trimmedName) {
      notify(pickLocale(locale, 'Ingresa un nombre para el PNJ.', 'Enter an NPC name.'), 'error');
      return;
    }

    const nowIso = new Date().toISOString();
    const tags = draft.tagsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 20);

    const record: WorldNpcEntity = {
      id: draft.id,
      name: trimmedName,
      role: draft.role.trim(),
      faction: draft.faction.trim(),
      kingdom: draft.kingdom.trim(),
      domain: draft.domain.trim(),
      location: draft.location.trim(),
      disposition: draft.disposition,
      status: draft.status,
      traits: draft.traits.trim(),
      tags,
      linkedCharacterIds: selectedNpc?.linkedCharacterIds ?? [],
      notes: draft.notes.trim(),
      gmSecrets: draft.gmSecrets.trim(),
      updatedAt: nowIso,
    };

    const isUpdate = Boolean(selectedNpc);
    const nextNpcs = isUpdate
      ? npcs.map((item) => (item.id === record.id ? record : item))
      : [record, ...npcs];

    await persistNpcs(
      nextNpcs,
      {
        id: `log-${Date.now()}`,
        sourceModule: 'npcs',
        action: isUpdate ? 'npc.updated' : 'npc.created',
        summary: `PNJ "${record.name}" (${[record.role, record.faction, record.kingdom].filter(Boolean).join(' · ') || 'Campaña'}) guardado.`,
        impact: 'local',
        timestamp: nowIso,
      },
      {
        npcId: record.id,
        npcName: record.name,
        faction: record.faction,
        kingdom: record.kingdom,
        domain: record.domain,
        action: isUpdate ? 'updated' : 'created',
      },
    );

    setSelectedId(record.id);
    setDraft(toNpcDraft(record));
    notify(
      pickLocale(locale, `PNJ "${record.name}" guardado.`, `NPC "${record.name}" saved.`),
      'success',
    );
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!selectedNpc) return;
    const nowIso = new Date().toISOString();
    const nextNpcs = npcs.filter((item) => item.id !== selectedNpc.id);

    await persistNpcs(
      nextNpcs,
      {
        id: `log-${Date.now()}`,
        sourceModule: 'npcs',
        action: 'npc.deleted',
        summary: `PNJ "${selectedNpc.name}" eliminado del directorio de campaña.`,
        impact: 'local',
        timestamp: nowIso,
      },
      {
        npcId: selectedNpc.id,
        npcName: selectedNpc.name,
        faction: selectedNpc.faction,
        kingdom: selectedNpc.kingdom,
        domain: selectedNpc.domain,
        action: 'deleted',
      },
    );

    setDeleteDialogOpen(false);
    const fallback = nextNpcs[0] ?? null;
    setSelectedId(fallback?.id ?? null);
    setDraft(fallback ? toNpcDraft(fallback) : createBlankNpcDraft());
    notify(pickLocale(locale, 'PNJ eliminado.', 'NPC deleted.'), 'info');
  }

  async function handleLoadStarterNpcs(): Promise<void> {
    const nowIso = new Date().toISOString();
    const starter = createStarterCampaignNpcs(nowIso);
    const existingNames = new Set(npcs.map((n) => n.name.trim().toLowerCase()));
    const additions = starter.filter((n) => !existingNames.has(n.name.trim().toLowerCase()));

    if (additions.length === 0) {
      notify(
        pickLocale(locale, 'Todos los PNJs base ya están cargados.', 'All starter NPCs are already loaded.'),
        'info',
      );
      return;
    }

    const nextNpcs = [...npcs, ...additions];
    await persistNpcs(
      nextNpcs,
      {
        id: `log-${Date.now()}`,
        sourceModule: 'npcs',
        action: 'npc.preloaded',
        summary: `Se precargaron ${additions.length} PNJs base en el directorio de campaña.`,
        impact: 'local',
        timestamp: nowIso,
      },
      {
        npcId: additions[0]?.id ?? 'starter',
        npcName: `${additions.length} PNJs base`,
        faction: '',
        kingdom: '',
        domain: '',
        action: 'preloaded',
      },
    );

    const firstAdded = additions[0];
    if (!selectedNpc && firstAdded) {
      selectNpc(firstAdded);
    }
    notify(
      pickLocale(locale, `${additions.length} PNJs base añadidos.`, `${additions.length} starter NPCs added.`),
      'success',
    );
  }

  function handleProjectPublic(): void {
    if (!draft.name.trim()) return;
    const meta = [draft.role, draft.faction, draft.kingdom, draft.domain]
      .filter(Boolean)
      .join(' · ');
    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'document',
      title: draft.name,
      subtitle: meta || pickLocale(locale, 'Personaje del mundo', 'World character'),
      rawBody: [draft.traits, draft.notes].filter(Boolean).join('\n\n') || 'Sin descripción pública.',
      themeClass: 'texture-clean font-royal',
    });
    notify(
      pickLocale(
        locale,
        'Ficha pública proyectada (Secretos del DM ocultos).',
        'Public card projected (GM secrets hidden).',
      ),
      'success',
    );
  }

  async function handleSendToPress(): Promise<void> {
    if (!draft.name.trim()) return;
    await onQueueDraft({
      sourceModule: 'npcs',
      suggestedType: 'news',
      headline: `${draft.name}: movimientos en ${draft.domain || draft.location || 'la región'}`,
      body:
        draft.notes.trim() ||
        `Fuentes locales mencionan actividad reciente vinculada a ${draft.name} (${draft.role || 'figura local'}).`,
    });
    notify(
      pickLocale(locale, 'Mención enviada al buzón de La Voz del Conejo.', 'Mention queued for Press Inbox.'),
      'success',
    );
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
                  {pickLocale(locale, 'Directorio de Campaña', 'Campaign Directory')}
                </span>
                <h1 className="font-display text-lg font-bold text-[var(--ui-text)]">
                  {pickLocale(locale, 'Caras en la Multitud', 'Faces in the Crowd')}
                </h1>
              </div>
              <button
                type="button"
                onClick={startNewNpc}
                className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                {pickLocale(locale, 'Nuevo', 'New')}
              </button>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-[var(--ui-text-muted)]"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={pickLocale(
                  locale,
                  'Buscar nombre, facción, reino, dominio...',
                  'Search name, faction, kingdom, domain...',
                )}
                className="surface-recessed w-full rounded py-1.5 pr-3 pl-8 text-xs text-[var(--ui-text)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Filtrar por reino"
                value={kingdomFilter}
                onChange={(e) => setKingdomFilter(e.target.value)}
                className="surface-recessed rounded px-2 py-1 text-[11px] text-[var(--ui-text)]"
              >
                <option value="all">{pickLocale(locale, 'Todos los reinos', 'All kingdoms')}</option>
                {facets.kingdoms.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por dominio"
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                className="surface-recessed rounded px-2 py-1 text-[11px] text-[var(--ui-text)]"
              >
                <option value="all">{pickLocale(locale, 'Todos los dominios', 'All domains')}</option>
                {facets.domains.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por facción"
                value={factionFilter}
                onChange={(e) => setFactionFilter(e.target.value)}
                className="surface-recessed rounded px-2 py-1 text-[11px] text-[var(--ui-text)]"
              >
                <option value="all">{pickLocale(locale, 'Todas las facciones', 'All factions')}</option>
                {facets.factions.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por actitud"
                value={dispositionFilter}
                onChange={(e) => setDispositionFilter(e.target.value as NpcDisposition | 'all')}
                className="surface-recessed rounded px-2 py-1 text-[11px] text-[var(--ui-text)]"
              >
                <option value="all">{pickLocale(locale, 'Cualquier actitud', 'Any disposition')}</option>
                <option value="ally">{pickLocale(locale, 'Aliados', 'Allies')}</option>
                <option value="neutral">{pickLocale(locale, 'Neutrales', 'Neutral')}</option>
                <option value="hostile">{pickLocale(locale, 'Hostiles', 'Hostile')}</option>
                <option value="unknown">{pickLocale(locale, 'Desconocidos', 'Unknown')}</option>
              </select>
            </div>
          </div>
        }
        sidebarBody={
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[var(--ui-text-muted)]">
              <span className="inline-flex items-center gap-1">
                <Filter className="h-3 w-3" />
                {filteredNpcs.length} / {npcs.length} PNJs
              </span>
              {hasNpcFiltersActive(query, kingdomFilter, domainFilter, factionFilter, dispositionFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setKingdomFilter('all');
                    setDomainFilter('all');
                    setFactionFilter('all');
                    setDispositionFilter('all');
                  }}
                  className="text-[var(--ui-accent)] hover:underline"
                >
                  {pickLocale(locale, 'Limpiar filtros', 'Reset')}
                </button>
              )}
            </div>

            {filteredNpcs.length === 0 ? (
              <div className="surface-recessed rounded p-4 text-center text-xs text-[var(--ui-text-muted)]">
                <Users className="mx-auto mb-1.5 h-5 w-5 opacity-60" strokeWidth={1.75} />
                {pickLocale(
                  locale,
                  'No hay PNJs que coincidan con la búsqueda actual.',
                  'No NPCs match the current filters.',
                )}
              </div>
            ) : (
              <ul className="space-y-1.5">
                {filteredNpcs.map((npc) => {
                  const isSelected = selectedId === npc.id;
                  return (
                    <li key={npc.id}>
                      <button
                        type="button"
                        onClick={() => selectNpc(npc)}
                        className={`w-full rounded border px-3 py-2 text-left transition-colors duration-250 ${
                          isSelected
                            ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)] text-[var(--ui-text)]'
                            : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)] hover:border-[var(--ui-border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-[var(--ui-text)]">
                            {npc.name}
                          </span>
                          <span className={`font-mono-tech text-[10px] uppercase ${DISPOSITION_STYLE[npc.disposition]}`}>
                            {npc.disposition}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-[var(--ui-text-secondary)]">
                          {[npc.role, npc.faction].filter(Boolean).join(' · ') || 'Sin rol'}
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[var(--ui-text-muted)]">
                          <span className="truncate">
                            {[npc.kingdom, npc.domain].filter(Boolean).join(' / ') || npc.location || 'Sin territorio'}
                          </span>
                          {npc.linkedCharacterIds.length > 0 && (
                            <span className="font-mono-tech shrink-0 text-[var(--ui-accent)]">
                              {npc.linkedCharacterIds.length} PJ
                            </span>
                          )}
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
          <div className="p-3.5">
            <button
              type="button"
              onClick={() => void handleLoadStarterNpcs()}
              className="btn-slate flex w-full items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Cargar PNJs base de campaña', 'Load starter campaign NPCs')}
            </button>
          </div>
        }
        stageContent={
          <div key={draft.id} className="animate-panel-reveal p-6 lg:p-8">
            <NpcDetailForm
              draft={draft}
              isExisting={Boolean(selectedNpc)}
              linkedRelations={linkedRelations}
              locale={locale}
              onChange={setDraft}
              onSave={(e) => void handleSaveNpc(e)}
              onDelete={() => setDeleteDialogOpen(true)}
              onProjectPublic={handleProjectPublic}
              onSendToPress={() => void handleSendToPress()}
            />
          </div>
        }
      />

      <ConfirmDialog
        open={deleteDialogOpen}
        title={pickLocale(locale, 'Eliminar PNJ', 'Delete NPC')}
        message={pickLocale(
          locale,
          `¿Deseas eliminar a "${selectedNpc?.name ?? ''}" del directorio de campaña?`,
          `Delete "${selectedNpc?.name ?? ''}" from the campaign directory?`,
        )}
        confirmLabel={pickLocale(locale, 'Eliminar', 'Delete')}
        cancelLabel={pickLocale(locale, 'Cancelar', 'Cancel')}
        destructive
        onCancel={() => setDeleteDialogOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </>
  );
}
