import { useState } from 'react';
import {
  Dices,
  Ear,
  Eye,
  EyeOff,
  Lock,
  MonitorPlay,
  Newspaper,
  Trash2,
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
import { generateRumorEntry } from './rumorsEngine';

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

  const history = campaign.rumors.history;
  const activeRumor: RumorEntry | null =
    history.find((item) => item.id === selectedId) ?? history[0] ?? null;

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
      await onSaveCampaign(
        {
          ...campaign,
          rumors: { history: nextHistory },
        },
        'rumors',
      );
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

  async function handleSendToPress(entry: RumorEntry): Promise<void> {
    await onQueueDraft({
      sourceModule: 'rumors',
      suggestedType: 'news',
      headline:
        locale === 'es'
          ? `Murmullos en ${entry.town}: ${entry.npcName}`
          : `Whispers in ${entry.town}: ${entry.npcName}`,
      body: entry.rumorText,
    });
    notify(
      pickLocale(locale, 'Rumor enviado al Buzón de Redacción de La Voz del Conejo.', "Rumor sent to The Rabbit's Voice editorial inbox."),
      'success',
    );
  }

  function handleProjectRumor(entry: RumorEntry): void {
    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'rumor',
      title: locale === 'es' ? `Oído en ${entry.town}` : `Overheard in ${entry.town}`,
      subtitle: `${entry.npcName} · ${entry.npcRole}`,
      rawBody: entry.rumorText,
    });
    notify(
      pickLocale(locale, 'Rumor público proyectado en Segunda Pantalla (Notas del DM ocultas).', 'Public rumor projected to Second Screen (GM notes kept private).'),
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
    <div className="grid h-full grid-cols-1 overflow-hidden lg:grid-cols-[360px_1fr]">
      {/* Left Control Column */}
      <aside className="flex flex-col border-b border-[var(--ui-border)] bg-[var(--ui-surface)] lg:border-r lg:border-b-0">
        <div className="border-b border-[var(--ui-border)] px-5 py-4">
          <div className="flex items-center gap-2 text-[var(--ui-accent)]">
            <Ear className="h-4 w-4" strokeWidth={1.75} />
            <span className="font-mono-tech text-xs tracking-wider uppercase">
              {pickLocale(locale, 'Mesa en Vivo', 'Live Table')}
            </span>
          </div>
          <h1 className="font-display mt-1 text-xl font-bold text-[var(--ui-text)]">
            {pickLocale(locale, 'Susurros de Taberna', 'Tavern Whispers')}
          </h1>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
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
              className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-sm text-[var(--ui-text)] placeholder:text-[var(--ui-text-muted)]"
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
                className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-sm text-[var(--ui-text)] placeholder:text-[var(--ui-text-muted)]"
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
                className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-sm text-[var(--ui-text)] placeholder:text-[var(--ui-text-muted)]"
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
                className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2.5 py-2 text-sm text-[var(--ui-text)]"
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
                className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2.5 py-2 text-sm text-[var(--ui-text)]"
              >
                {(Object.keys(VERACITY_LABELS) as RumorVeracity[]).map((key) => (
                  <option key={key} value={key}>
                    {VERACITY_LABELS[key][locale]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={() => void handleGenerate()}
            className="flex w-full items-center justify-center gap-2 rounded bg-[var(--ui-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--ui-accent-ink)] hover:bg-[var(--ui-accent-hover)] disabled:opacity-60"
          >
            <Dices className="h-4 w-4" strokeWidth={1.75} />
            {isGenerating
              ? pickLocale(locale, 'Generando...', 'Generating...')
              : pickLocale(locale, 'Generar rumor', 'Generate rumor')}
          </button>

          {/* Saved History List */}
          <div className="border-t border-[var(--ui-border)] pt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
                {pickLocale(locale, 'Historial guardado', 'Saved history')}
              </span>
              <span className="font-mono-tech text-xs text-[var(--ui-text-muted)]">
                {history.length}
              </span>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-[var(--ui-text-muted)]">
                {pickLocale(locale, 'Aún no hay rumores en esta campaña.', 'No rumors recorded in this campaign yet.')}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {history.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full rounded border px-3 py-2 text-left text-xs transition ${
                        activeRumor?.id === item.id
                          ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)] text-[var(--ui-text)]'
                          : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)] hover:border-[var(--ui-border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold">{item.town} · {item.npcName}</span>
                        <span className="font-mono-tech shrink-0 text-[10px] uppercase text-[var(--ui-text-muted)]">
                          {VERACITY_LABELS[item.veracity][locale]}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[var(--ui-text-muted)]">{item.rumorText}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </aside>

      {/* Main Inspection & Live Action Pane */}
      <section className="flex flex-col overflow-y-auto bg-[var(--ui-bg)] p-6 lg:p-8">
        {!activeRumor ? (
          <div className="m-auto max-w-md border border-dashed border-[var(--ui-border-strong)] p-8 text-center">
            <Ear className="mx-auto mb-3 h-7 w-7 text-[var(--ui-text-muted)]" strokeWidth={1.5} />
            <h2 className="text-base font-semibold text-[var(--ui-text)]">
              {pickLocale(locale, 'Listo para improvisar en taberna', 'Ready for tavern improv')}
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Genera un rumor procedural 100% offline. Las notas privadas del DM permanecen separadas de la proyección a jugadores.', 'Generate an offline procedural rumor. Private GM notes remain separated from player projection.')}
            </p>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-2xl space-y-6">
            {/* Public Rumor Block */}
            <div className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] p-6">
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
                    className="inline-flex items-center gap-1.5 rounded border border-[var(--ui-border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--ui-text)] hover:border-[var(--ui-accent)]"
                  >
                    <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {pickLocale(locale, 'Proyectar público', 'Project public')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSendToPress(activeRumor)}
                    className="inline-flex items-center gap-1.5 rounded bg-[var(--ui-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--ui-accent-ink)] hover:bg-[var(--ui-accent-hover)]"
                  >
                    <Newspaper className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {pickLocale(locale, 'Enviar a Prensa', 'Send to Press')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(activeRumor.id)}
                    className="rounded border border-[var(--ui-border)] p-1.5 text-[var(--ui-text-muted)] hover:border-[var(--ui-danger)] hover:text-[var(--ui-danger)]"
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

            {/* Strictly Isolated Private GM Section */}
            <div className="rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-[var(--ui-text-muted)]" strokeWidth={1.75} />
                  <h3 className="text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
                    {pickLocale(locale, 'Solo DM · Gancho y Veracidad', 'GM Only · Hook & Veracity')}
                  </h3>
                  <span className="rounded border border-[var(--ui-border-strong)] px-2 py-0.5 font-mono-tech text-[11px] text-[var(--ui-text)]">
                    {VERACITY_LABELS[activeRumor.veracity][locale]}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDmNotes((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]"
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
      </section>
    </div>
  );
}
