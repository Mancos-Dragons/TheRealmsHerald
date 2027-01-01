import { useState } from 'react';
import {
  ArrowRight,
  Backpack,
  BookOpen,
  CalendarClock,
  CloudLightning,
  Crown,
  Dices,
  Ear,
  GitBranch,
  Inbox,
  KeyRound,
  Lock,
  Map as MapIcon,
  Megaphone,
  Newspaper,
  Scale,
  ScrollText,
  UserRound,
} from 'lucide-react';
import { formatCampaignDate } from '@core/calendar/DateSystem';
import type { Campaign } from '@core/campaign/schemas';
import { defaultDiceEngine, type DiceRollResult } from '@core/dice/DiceEngine';
import { translate, type SupportedLocale } from '@core/i18n/translations';
import {
  MODULE_CATALOG,
  type ModuleDescriptor,
  type ModuleId,
  type ModulePillar,
  type WorkspaceMode,
} from '@core/registry/ModuleCatalog';

interface HomeDashboardProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly workspaceMode: WorkspaceMode;
  readonly onOpenModule: (id: ModuleId) => void;
  readonly onAdvanceDate: (deltaDays: number) => Promise<void>;
}

const MODULE_ICONS: Record<ModuleId, typeof Newspaper> = {
  newspaper: Newspaper,
  documents: ScrollText,
  flyers: Megaphone,
  items: Backpack,
  timeline: CalendarClock,
  factions: Crown,
  consequences: GitBranch,
  public_opinion: Scale,
  npcs: UserRound,
  secrets: KeyRound,
  summary: BookOpen,
  rumors: Ear,
  entropy_weather: CloudLightning,
  scenes_maps: MapIcon,
};

const PILLAR_ORDER: readonly ModulePillar[] = ['press', 'live', 'world', 'characters'];

function QuickDiceWidget({ locale }: { readonly locale: SupportedLocale }) {
  const [expression, setExpression] = useState('1d20');
  const [lastRoll, setLastRoll] = useState<DiceRollResult | null>(null);
  const [errorText, setErrorText] = useState('');

  function roll(expr: string): void {
    try {
      setErrorText('');
      setExpression(expr);
      setLastRoll(defaultDiceEngine.roll(expr));
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : 'Expresión inválida');
    }
  }

  return (
    <div className="rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
          <Dices className="h-3.5 w-3.5 text-[var(--ui-accent)]" strokeWidth={1.75} />
          {translate(locale, 'home.quickDice')}
        </span>
        {lastRoll && (
          <span className="font-mono-tech text-lg font-bold text-[var(--ui-accent)]">
            {lastRoll.total}
          </span>
        )}
      </div>

      <div className="flex gap-1.5">
        <input
          type="text"
          aria-label="Expresión de dados"
          value={expression}
          onChange={(e) => setExpression(e.target.value)}
          className="font-mono-tech flex-1 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
        />
        <button
          type="button"
          onClick={() => roll(expression)}
          className="rounded bg-[var(--ui-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--ui-accent-ink)] hover:bg-[var(--ui-accent-hover)]"
        >
          {locale === 'es' ? 'Tirar' : 'Roll'}
        </button>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {['1d20', '2d6', '1d100', '4d6kh3'].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => roll(preset)}
            className="font-mono-tech rounded border border-[var(--ui-border)] px-2 py-0.5 text-[11px] text-[var(--ui-text-secondary)] hover:border-[var(--ui-accent)] hover:text-[var(--ui-text)]"
          >
            {preset}
          </button>
        ))}
      </div>

      {lastRoll && (
        <p className="font-mono-tech mt-2 text-[11px] text-[var(--ui-text-muted)]">
          [{lastRoll.rolls.join(', ')}]
          {lastRoll.modifier !== 0
            ? ` ${lastRoll.modifier > 0 ? '+' : ''}${lastRoll.modifier}`
            : ''}
        </p>
      )}
      {errorText && <p className="mt-1.5 text-xs text-[var(--ui-danger)]">{errorText}</p>}
    </div>
  );
}

function ModuleRow({
  mod,
  locale,
  onOpenModule,
}: {
  readonly mod: ModuleDescriptor;
  readonly locale: SupportedLocale;
  readonly onOpenModule: (id: ModuleId) => void;
}) {
  const Icon = MODULE_ICONS[mod.id];
  const isActive = mod.status === 'active';

  return (
    <div
      className={`flex items-start justify-between gap-4 border-b border-[var(--ui-border)] px-4 py-3.5 last:border-b-0 ${
        isActive ? 'hover:bg-[var(--ui-surface-elevated)]/60' : 'opacity-65'
      }`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Icon
          className={`mt-0.5 h-4 w-4 shrink-0 ${
            isActive ? 'text-[var(--ui-accent)]' : 'text-[var(--ui-text-muted)]'
          }`}
          strokeWidth={1.75}
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-[var(--ui-text)]">
              {translate(locale, mod.titleKey)}
            </h3>
            <span className="font-mono-tech rounded border border-[var(--ui-border-strong)] px-1.5 py-0.5 text-[10px] text-[var(--ui-text-muted)] uppercase">
              {mod.operationalMode}
            </span>
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--ui-text-secondary)]">
            {translate(locale, mod.descKey)}
          </p>
        </div>
      </div>

      {isActive ? (
        <button
          type="button"
          data-module={mod.id}
          onClick={() => onOpenModule(mod.id)}
          className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--ui-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--ui-accent)] hover:bg-[var(--ui-accent)] hover:text-[var(--ui-accent-ink)]"
        >
          {translate(locale, 'btn.launch')}
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      ) : (
        <span className="font-mono-tech inline-flex shrink-0 items-center gap-1 rounded border border-[var(--ui-border)] px-2.5 py-1 text-[11px] text-[var(--ui-text-muted)]">
          <Lock className="h-3 w-3" strokeWidth={1.75} />
          {translate(locale, 'status.planned')} {mod.wave}
        </span>
      )}
    </div>
  );
}

export function HomeDashboard({
  campaign,
  locale,
  workspaceMode,
  onOpenModule,
  onAdvanceDate,
}: HomeDashboardProps) {
  const formattedDate = formatCampaignDate(
    campaign.currentDateIso,
    campaign.calendarPreset,
    locale,
  );

  const visibleModules = MODULE_CATALOG.filter(
    (mod) =>
      workspaceMode === 'prep'
        ? true
        : mod.operationalMode === 'live' || mod.operationalMode === 'both',
  );

  return (
    <div className="h-full overflow-y-auto bg-[var(--ui-bg)] px-6 py-6 lg:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Asymmetric Command Header */}
        <header className="grid grid-cols-1 gap-4 border-b border-[var(--ui-border)] pb-6 lg:grid-cols-[1fr_320px]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tech text-xs tracking-wider text-[var(--ui-accent)] uppercase">
                {translate(locale, 'app.brand')} · {campaign.name}
              </span>
              <span className="font-mono-tech rounded border border-[var(--ui-success)]/40 px-2 py-0.5 text-[11px] text-[var(--ui-success)]">
                {translate(locale, 'home.offlineBadge')}
              </span>
            </div>
            <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[var(--ui-text)]">
              {translate(locale, 'home.heading')}
            </h1>
            <p className="mt-1 max-w-xl text-sm text-[var(--ui-text-secondary)]">
              {translate(locale, 'home.subtitle')}
            </p>

            {/* Campaign Master Clock Strip */}
            <div className="mt-4 inline-flex flex-wrap items-center gap-3 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3.5 py-2">
              <CalendarClock className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
              <span className="font-mono-tech text-xs text-[var(--ui-text)]">{formattedDate}</span>
              <div className="flex items-center gap-1.5 border-l border-[var(--ui-border)] pl-3">
                <button
                  type="button"
                  onClick={() => void onAdvanceDate(1)}
                  className="font-mono-tech rounded border border-[var(--ui-border-strong)] px-2 py-0.5 text-xs text-[var(--ui-text-secondary)] hover:border-[var(--ui-accent)] hover:text-[var(--ui-text)]"
                >
                  {translate(locale, 'campaign.advanceDay')}
                </button>
                <button
                  type="button"
                  onClick={() => void onAdvanceDate(7)}
                  className="font-mono-tech rounded border border-[var(--ui-border-strong)] px-2 py-0.5 text-xs text-[var(--ui-text-secondary)] hover:border-[var(--ui-accent)] hover:text-[var(--ui-text)]"
                >
                  {translate(locale, 'campaign.advanceWeek')}
                </button>
              </div>
            </div>
          </div>

          <QuickDiceWidget locale={locale} />
        </header>

        {/* Main 2-Column Asymmetric Body: Catalog + Living Campaign Pulse */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-5">
            {PILLAR_ORDER.map((pillar) => {
              const group = visibleModules.filter((mod) => mod.pillar === pillar);
              if (group.length === 0) return null;
              return (
                <section
                  key={pillar}
                  className="overflow-hidden rounded border border-[var(--ui-border)] bg-[var(--ui-surface)]"
                >
                  <div className="flex items-center justify-between border-b border-[var(--ui-border)] bg-[var(--ui-surface-elevated)]/50 px-4 py-2.5">
                    <h2 className="text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
                      {translate(locale, `pillar.${pillar}`)}
                    </h2>
                    <span className="font-mono-tech text-[11px] text-[var(--ui-text-muted)]">
                      {group.filter((m) => m.status === 'active').length}/{group.length}
                    </span>
                  </div>
                  <div>
                    {group.map((mod) => (
                      <ModuleRow
                        key={mod.id}
                        mod={mod}
                        locale={locale}
                        onOpenModule={onOpenModule}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Right Operational Column: Editorial Inbox & Action Log */}
          <aside className="space-y-5">
            <div className="rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4">
              <div className="mb-3 flex items-center justify-between border-b border-[var(--ui-border)] pb-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
                  <Inbox className="h-3.5 w-3.5 text-[var(--ui-accent)]" strokeWidth={1.75} />
                  {translate(locale, 'home.inbox')}
                </span>
                <span className="font-mono-tech text-xs text-[var(--ui-text-muted)]">
                  {campaign.editorialInbox.length}
                </span>
              </div>
              {campaign.editorialInbox.length === 0 ? (
                <p className="text-xs text-[var(--ui-text-muted)]">
                  {locale === 'es'
                    ? 'Envía rumores o eventos al buzón para redactarlos en La Voz del Conejo.'
                    : "Send rumors or world events to queue drafts for The Rabbit's Voice."}
                </p>
              ) : (
                <ul className="space-y-2">
                  {campaign.editorialInbox.slice(0, 5).map((draft) => (
                    <li key={draft.id} className="border-b border-[var(--ui-border)] pb-2 last:border-b-0">
                      <p className="text-xs font-medium text-[var(--ui-text)]">{draft.headline}</p>
                      <button
                        type="button"
                        onClick={() => onOpenModule('newspaper')}
                        className="mt-1 text-[11px] text-[var(--ui-accent)] hover:underline"
                      >
                        {locale === 'es' ? 'Abrir en La Voz del Conejo' : 'Open in Press'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4">
              <div className="mb-3 flex items-center justify-between border-b border-[var(--ui-border)] pb-2">
                <span className="text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
                  {translate(locale, 'home.actionLog')}
                </span>
                <span className="font-mono-tech text-xs text-[var(--ui-text-muted)]">
                  {campaign.actionLog.length}
                </span>
              </div>
              <ul className="space-y-2.5">
                {campaign.actionLog.slice(0, 8).map((entry) => (
                  <li key={entry.id} className="text-xs">
                    <span className="font-mono-tech text-[10px] text-[var(--ui-accent)] uppercase">
                      {entry.sourceModule}
                    </span>
                    <p className="text-[var(--ui-text-secondary)]">{entry.summary}</p>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
