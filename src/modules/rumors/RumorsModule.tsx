import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Dices,
  Ear,
  Eye,
  EyeOff,
  GripVertical,
  Lock,
  MonitorPlay,
  Newspaper,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  Campaign,
  EditorialDraft,
  RumorCategory,
  RumorEntry,
  RumorVeracity,
} from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';
import { generateRumorEntry, reorderRumorList } from './rumorsEngine';

export interface RumorsModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
  readonly onQueueDraft: (draft: Omit<EditorialDraft, 'id' | 'createdAt'>) => Promise<void>;
}

const VERACITY_LABELS: Record<RumorVeracity, { es: string; en: string }> = {
  true: { es: 'Verdadero', en: 'True' },
  half: { es: 'Verdad a medias', en: 'Half-truth' },
  false: { es: 'Falso', en: 'False' },
};

const CATEGORY_LABELS: Record<RumorCategory, { es: string; en: string }> = {
  local: { es: 'Vida local', en: 'Local life' },
  politics: { es: 'Política', en: 'Politics' },
  arcane: { es: 'Arcano', en: 'Arcane' },
  treasure: { es: 'Tesoros', en: 'Treasure' },
  crime: { es: 'Crimen', en: 'Crime' },
};

export default function RumorsModule({
  campaign,
  locale,
  onSaveCampaign,
  onQueueDraft,
}: RumorsModuleProps) {
  const { notify } = useToast();
  const [town, setTown] = useState('');
  const [npcName, setNpcName] = useState('');
  const [npcRole, setNpcRole] = useState('');
  const [category, setCategory] = useState<RumorCategory>('local');
  const [veracity, setVeracity] = useState<RumorVeracity>('half');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showDmNotes, setShowDmNotes] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(
    campaign.rumors.history[0]?.id ?? null,
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  const history = campaign.rumors.history;
  const activeRumor: RumorEntry | null =
    history.find((item) => item.id === selectedId) ?? history[0] ?? null;

  const rosterSuggestions = [
    ...campaign.worldEntities.npcs.map((npc) => ({
      key: `npc:${npc.id}`,
      label: `${npc.name}${npc.role ? ` (${npc.role})` : ''}`,
      name: npc.name,
      role: npc.role,
      town: npc.location,
    })),
    ...campaign.characters.sheets.map((sheet) => ({
      key: `pc:${sheet.data.id}`,
      label: `PJ: ${sheet.data.name}${sheet.data.classRole ? ` (${sheet.data.classRole})` : ''}`,
      name: sheet.data.name,
      role: sheet.data.classRole,
      town: sheet.data.hometown,
    })),
  ];

  async function handleGenerate(): Promise<void> {
    setIsGenerating(true);
    try {
      const entry = await generateRumorEntry({
        town,
        npcName,
        npcRole,
        category,
        veracity,
        locale,
      });

      const nextHistory = [entry, ...history].slice(0, 200);
      await onSaveCampaign({ ...campaign, rumors: { history: nextHistory } }, 'rumors');
      setSelectedId(entry.id);
      eventBus.emit('rumor.generated', {
        campaignId: campaign.id,
        rumorId: entry.id,
        town: entry.town,
        npcName: entry.npcName,
        text: entry.rumorText,
        veracity: entry.veracity,
      });
    } catch {
      notify(pickLocale(locale, 'Error generando el rumor.', 'Failed to generate rumor.'), 'error');
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleReorder(fromIndex: number, toIndex: number): Promise<void> {
    if (fromIndex === toIndex) return;
    const reordered = reorderRumorList(history, fromIndex, toIndex);
    await onSaveCampaign({ ...campaign, rumors: { history: reordered } }, 'rumors');
  }

  async function handleSendToPress(entry: RumorEntry): Promise<void> {
    await onQueueDraft({
      sourceModule: 'rumors',
      suggestedType: 'news',
      headline: pickLocale(
        locale,
        `Murmullos en ${entry.town}: ${entry.npcName}`,
        `Whispers in ${entry.town}: ${entry.npcName}`,
      ),
      body: entry.rumorText,
    });
    notify(
      pickLocale(
        locale,
        'Rumor enviado al Buzón de Redacción de La Voz del Conejo.',
        "Rumor sent to The Rabbit's Voice editorial inbox.",
      ),
      'success',
    );
  }

  function handleProjectRumor(entry: RumorEntry): void {
    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'rumor',
      title: pickLocale(locale, `Oído en ${entry.town}`, `Overheard in ${entry.town}`),
      subtitle: `${entry.npcName} · ${entry.npcRole}`,
      rawBody: entry.rumorText,
    });
    notify(
      pickLocale(
        locale,
        'Rumor público proyectado en Segunda Pantalla (Notas del DM ocultas).',
        'Public rumor projected to Second Screen (GM notes kept private).',
      ),
      'success',
    );
  }

  async function handleDelete(id: string): Promise<void> {
    const nextHistory = history.filter((item) => item.id !== id);
    await onSaveCampaign({ ...campaign, rumors: { history: nextHistory } }, 'rumors');
    if (selectedId === id) {
      setSelectedId(nextHistory[0]?.id ?? null);
    }
  }

  return (
    <ToolWorkspaceLayout
      stageClassName="surface-workbench"
      sidebarHeader={
        <div className="px-5 py-3.5">
          <div className="flex items-center gap-1.5 text-[var(--ui-accent)]">
            <Ear className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="font-mono-tech text-[11px] tracking-wider uppercase">
              {pickLocale(locale, 'Mesa en Vivo · Ordenable', 'Live Table · Sortable')}
            </span>
          </div>
          <h1 className="font-display mt-0.5 text-lg font-bold text-[var(--ui-text)]">
            {pickLocale(locale, 'Susurros de Taberna', 'Tavern Whispers')}
          </h1>
        </div>
      }
      sidebarBody={
        <div className="space-y-4">
          {rosterSuggestions.length > 0 && (
            <div className="surface-recessed rounded p-2.5">
              <label
                htmlFor="rumor-entity-pick"
                className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ui-accent)]"
              >
                <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                {pickLocale(locale, 'Usar PNJ/PJ de la campaña', 'Fill from campaign registry')}
              </label>
              <select
                id="rumor-entity-pick"
                defaultValue=""
                onChange={(e) => {
                  const chosen = rosterSuggestions.find((item) => item.key === e.target.value);
                  if (!chosen) return;
                  setNpcName(chosen.name);
                  if (chosen.role) setNpcRole(chosen.role);
                  if (chosen.town) setTown(chosen.town);
                }}
                className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 py-1.5 text-xs text-[var(--ui-text)]"
              >
                <option value="">
                  {pickLocale(locale, 'Seleccionar personaje vinculado...', 'Select linked character...')}
                </option>
                {rosterSuggestions.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="rumor-town" className="mb-1 block text-xs font-medium text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Pueblo o ciudad', 'Town / City')}
            </label>
            <input
              id="rumor-town"
              type="text"
              value={town}
              onChange={(e) => setTown(e.target.value)}
              placeholder={pickLocale(locale, 'Ej: Vado Verde', 'e.g. Greenford')}
              className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rumor-npc" className="mb-1 block text-xs font-medium text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Personaje', 'Character')}
              </label>
              <input
                id="rumor-npc"
                type="text"
                value={npcName}
                onChange={(e) => setNpcName(e.target.value)}
                placeholder="Ej: Silas"
                className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
              />
            </div>
            <div>
              <label htmlFor="rumor-role" className="mb-1 block text-xs font-medium text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Oficio / Rol', 'Role')}
              </label>
              <input
                id="rumor-role"
                type="text"
                value={npcRole}
                onChange={(e) => setNpcRole(e.target.value)}
                placeholder={pickLocale(locale, 'Ej: Herrero', 'e.g. Blacksmith')}
                className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rumor-cat" className="mb-1 block text-xs font-medium text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Temática', 'Category')}
              </label>
              <select
                id="rumor-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as RumorCategory)}
                className="surface-recessed w-full rounded px-2.5 py-2 text-sm text-[var(--ui-text)]"
              >
                {(Object.keys(CATEGORY_LABELS) as RumorCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {CATEGORY_LABELS[key][locale]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rumor-veracity" className="mb-1 block text-xs font-medium text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Veracidad (DM)', 'Veracity (GM)')}
              </label>
              <select
                id="rumor-veracity"
                value={veracity}
                onChange={(e) => setVeracity(e.target.value as RumorVeracity)}
                className="surface-recessed w-full rounded px-2.5 py-2 text-sm text-[var(--ui-text)]"
              >
                {(Object.keys(VERACITY_LABELS) as RumorVeracity[]).map((key) => (
                  <option key={key} value={key}>
                    {VERACITY_LABELS[key][locale]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Draggable / Reorderable Rumors History */}
          <div className="border-t border-[var(--ui-border)] pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
                {pickLocale(locale, 'Historial (arrastra para ordenar)', 'History (drag to sort)')}
              </span>
              <span className="font-mono-tech text-xs text-[var(--ui-text-muted)]">
                {history.length}
              </span>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-[var(--ui-text-muted)]">
                {pickLocale(locale, 'Aún no hay rumores en esta campaña.', 'No rumors recorded yet.')}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {history.map((item, index) => {
                  const isDragging = dragIndex === index;
                  const isDropTarget = dropTargetIndex === index && dragIndex !== index;
                  return (
                    <li
                      key={item.id}
                      draggable
                      onDragStart={(e) => {
                        setDragIndex(index);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', String(index));
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dropTargetIndex !== index) setDropTargetIndex(index);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const from = dragIndex ?? Number.parseInt(e.dataTransfer.getData('text/plain'), 10);
                        setDragIndex(null);
                        setDropTargetIndex(null);
                        if (Number.isFinite(from)) {
                          void handleReorder(from, index);
                        }
                      }}
                      onDragEnd={() => {
                        setDragIndex(null);
                        setDropTargetIndex(null);
                      }}
                      className={`group flex items-stretch gap-1 rounded border transition-all duration-250 ${
                        isDropTarget
                          ? 'border-t-2 border-[var(--ui-accent)] bg-[var(--ui-accent)]/10'
                          : activeRumor?.id === item.id
                            ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)]'
                            : 'border-[var(--ui-border)] bg-[var(--ui-input)] hover:border-[var(--ui-border-strong)]'
                      } ${isDragging ? 'opacity-45' : ''}`}
                    >
                      <div
                        className="flex cursor-grab items-center px-1.5 text-[var(--ui-text-muted)] active:cursor-grabbing"
                        title={pickLocale(locale, 'Arrastrar para reordenar', 'Drag to reorder')}
                      >
                        <GripVertical className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className="min-w-0 flex-1 py-2 pr-1 text-left text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-semibold text-[var(--ui-text)]">
                            {item.town} · {item.npcName}
                          </span>
                          <span className="font-mono-tech shrink-0 text-[10px] text-[var(--ui-text-muted)] uppercase">
                            {VERACITY_LABELS[item.veracity][locale]}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-[var(--ui-text-muted)]">{item.rumorText}</p>
                      </button>

                      <div className="flex flex-col justify-center gap-0.5 pr-1 opacity-60 transition-opacity duration-250 group-hover:opacity-100">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => void handleReorder(index, index - 1)}
                          className="rounded p-0.5 text-[var(--ui-text-muted)] hover:text-[var(--ui-accent)] disabled:opacity-25"
                          aria-label={pickLocale(locale, 'Subir rumor', 'Move rumor up')}
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={index === history.length - 1}
                          onClick={() => void handleReorder(index, index + 1)}
                          className="rounded p-0.5 text-[var(--ui-text-muted)] hover:text-[var(--ui-accent)] disabled:opacity-25"
                          aria-label={pickLocale(locale, 'Bajar rumor', 'Move rumor down')}
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      }
      sidebarFooter={
        <div className="p-3.5">
          <button
            type="button"
            disabled={isGenerating}
            onClick={() => void handleGenerate()}
            className="btn-brass flex w-full items-center justify-center gap-2 rounded px-4 py-2.5 text-xs font-semibold disabled:opacity-60"
          >
            <Dices className="h-4 w-4" strokeWidth={1.75} />
            {isGenerating
              ? pickLocale(locale, 'Generando...', 'Generating...')
              : pickLocale(locale, 'Generar rumor', 'Generate rumor')}
          </button>
        </div>
      }
      stageContent={
        <div className="flex h-full flex-col p-6 lg:p-8">
          {!activeRumor ? (
            <div className="surface-raised m-auto max-w-md rounded-md p-8 text-center">
              <Ear className="mx-auto mb-3 h-7 w-7 text-[var(--ui-text-muted)]" strokeWidth={1.5} />
              <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
                {pickLocale(locale, 'Listo para improvisar en taberna', 'Ready for tavern improv')}
              </h2>
              <p className="mt-1.5 text-sm text-[var(--ui-text-secondary)]">
                {pickLocale(
                  locale,
                  'Genera un rumor procedural 100% offline. Puedes arrastrar los rumores del historial para ordenarlos según tu sesión.',
                  'Generate an offline procedural rumor and drag items in history to order them for your session.',
                )}
              </p>
            </div>
          ) : (
            <div key={activeRumor.id} className="animate-panel-reveal mx-auto w-full max-w-2xl space-y-5">
              <div className="surface-raised rounded-md p-6">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] pb-3">
                  <div>
                    <span className="font-mono-tech text-xs tracking-wider text-[var(--ui-accent)] uppercase">
                      {activeRumor.town} · {CATEGORY_LABELS[activeRumor.category][locale]}
                    </span>
                    <h2 className="mt-0.5 text-lg font-semibold text-[var(--ui-text)]">
                      {activeRumor.npcName} ({activeRumor.npcRole})
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleProjectRumor(activeRumor)}
                      className="btn-slate inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium"
                    >
                      <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {pickLocale(locale, 'Proyectar público', 'Project public')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSendToPress(activeRumor)}
                      className="btn-brass inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold"
                    >
                      <Newspaper className="h-3.5 w-3.5" strokeWidth={1.75} />
                      {pickLocale(locale, 'Enviar a Prensa', 'Send to Press')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(activeRumor.id)}
                      className="btn-slate rounded p-1.5 text-[var(--ui-text-muted)] hover:border-[var(--ui-danger)] hover:text-[var(--ui-danger)]"
                      aria-label={pickLocale(locale, 'Eliminar rumor', 'Delete rumor')}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  </div>
                </div>

                <blockquote
                  data-testid="rumor-public-text"
                  className="border-l-2 border-[var(--ui-accent)] pl-4 text-base leading-relaxed text-[var(--ui-text)] italic"
                >
                  “{activeRumor.rumorText}”
                </blockquote>
              </div>

              <div className="surface-raised rounded-md p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-[var(--ui-text-muted)]" strokeWidth={1.75} />
                    <h3 className="text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
                      {pickLocale(locale, 'Solo DM · Gancho y Veracidad', 'GM Only · Hook & Veracity')}
                    </h3>
                    <span className="font-mono-tech rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2 py-0.5 text-[11px] text-[var(--ui-text)]">
                      {VERACITY_LABELS[activeRumor.veracity][locale]}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDmNotes((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs text-[var(--ui-text-secondary)] transition-colors duration-250 hover:text-[var(--ui-text)]"
                  >
                    {showDmNotes ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {pickLocale(locale, 'Ocultar', 'Hide')}
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                        {pickLocale(locale, 'Mostrar', 'Show')}
                      </>
                    )}
                  </button>
                </div>

                {showDmNotes && (
                  <p
                    data-testid="rumor-dm-notes"
                    className="mt-3 text-sm leading-relaxed text-[var(--ui-text-secondary)]"
                  >
                    {activeRumor.dmNotes}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      }
    />
  );
}
