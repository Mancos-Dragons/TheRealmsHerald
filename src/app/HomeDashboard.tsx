import { useState } from 'react';
import {
  ArrowRight,
  Backpack,
  BookMarked,
  BookOpen,
  CalendarClock,
  ChevronDown,
  CloudLightning,
  Crown,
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
  UserCheck,
  UserRound,
} from 'lucide-react';
import { formatCampaignDate } from '@core/calendar/DateSystem';
import type { Campaign } from '@core/campaign/schemas';
import { pickLocale, translate, type SupportedLocale } from '@core/i18n/translations';
import {
  MODULE_CATALOG,
  type ModuleDescriptor,
  type ModuleId,
  type ModulePillar,
  type WorkspaceMode,
} from '@core/registry/ModuleCatalog';
import { DiceTrayWidget } from '@shared/ui/DiceTrayWidget';
import { Modal } from '@shared/ui/Modal';

interface HomeDashboardProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly workspaceMode: WorkspaceMode;
  readonly onOpenModule: (id: ModuleId) => void;
  readonly onOpenGuides: () => void;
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
  characters: UserCheck,
  npcs: UserRound,
  secrets: KeyRound,
  summary: BookOpen,
  rumors: Ear,
  entropy_weather: CloudLightning,
  scenes_maps: MapIcon,
};

const PILLAR_ORDER: readonly ModulePillar[] = ['press', 'live', 'world', 'characters'];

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
        isActive ? 'hover:bg-[var(--ui-surface-elevated)]/65' : 'opacity-65'
      }`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <div
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded border ${
            isActive
              ? 'border-[var(--ui-border-strong)] bg-[var(--ui-input)] text-[var(--ui-accent)] shadow-inner'
              : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-muted)]'
          }`}
        >
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[var(--ui-text)]">
            {translate(locale, mod.titleKey)}
          </h3>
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
          className="btn-slate inline-flex shrink-0 items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold text-[var(--ui-accent-hover)]"
        >
          {translate(locale, 'btn.launch')}
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      ) : (
        <span className="font-mono-tech inline-flex shrink-0 items-center gap-1 rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-2.5 py-1 text-[11px] text-[var(--ui-text-muted)]">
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
  onOpenGuides,
  onAdvanceDate,
}: HomeDashboardProps) {
  const [expandedPillars, setExpandedPillars] = useState<Record<ModulePillar, boolean>>({
    press: true,
    live: true,
    characters: true,
    world: false,
  });
  const [showLedgerModal, setShowLedgerModal] = useState(false);

  const formattedDate = formatCampaignDate(
    campaign.currentDateIso,
    campaign.calendarPreset,
    locale,
  );

  const visibleModules = MODULE_CATALOG.filter((mod) =>
    workspaceMode === 'prep'
      ? true
      : mod.operationalMode === 'live' || mod.operationalMode === 'both',
  );

  function togglePillar(pillar: ModulePillar): void {
    setExpandedPillars((prev) => ({ ...prev, [pillar]: !prev[pillar] }));
  }

  function setAllPillars(expanded: boolean): void {
    setExpandedPillars({
      press: expanded,
      live: expanded,
      world: expanded,
      characters: expanded,
    });
  }

  return (
    <div className="surface-workbench h-full overflow-y-auto px-6 py-6 lg:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Workbench Header + Animated Dice Tray */}
        <header className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px]">
          <div className="surface-raised flex flex-col justify-between rounded-md p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-tech text-xs tracking-wider text-[var(--ui-accent)] uppercase">
                  {translate(locale, 'app.brand')} · {campaign.name}
                </span>
                <span className="font-mono-tech rounded border border-[var(--ui-success)]/40 bg-[var(--ui-input)] px-2 py-0.5 text-[11px] text-[var(--ui-success)]">
                  {translate(locale, 'home.offlineBadge')}
                </span>
              </div>
              <h1 className="font-display mt-2 text-3xl font-bold tracking-tight text-[var(--ui-text)]">
                {translate(locale, 'home.heading')}
              </h1>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--ui-text-secondary)]">
                {translate(locale, 'home.subtitle')}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="surface-recessed inline-flex flex-wrap items-center gap-3 rounded px-3.5 py-2">
                <CalendarClock className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
                <span className="font-mono-tech text-xs text-[var(--ui-text)]">{formattedDate}</span>
                <div className="flex items-center gap-1.5 border-l border-[var(--ui-border)] pl-3">
                  <button
                    type="button"
                    onClick={() => void onAdvanceDate(1)}
                    className="btn-slate font-mono-tech rounded px-2 py-0.5 text-xs"
                  >
                    {translate(locale, 'campaign.advanceDay')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onAdvanceDate(7)}
                    className="btn-slate font-mono-tech rounded px-2 py-0.5 text-xs"
                  >
                    {translate(locale, 'campaign.advanceWeek')}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenGuides}
                className="btn-brass inline-flex items-center gap-1.5 rounded px-3.5 py-2 text-xs font-semibold"
              >
                <BookMarked className="h-3.5 w-3.5" strokeWidth={1.75} />
                {pickLocale(locale, 'Ayudas de Reglas', 'Rules Reference')}
              </button>
            </div>
          </div>

          <DiceTrayWidget locale={locale} compact />
        </header>

        {/* Main 2-Column Body: Collapsible Pillars + Compact Campaign Desk */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
                {pickLocale(locale, 'Herramientas por módulo', 'Tools by pillar')}
              </h2>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setAllPillars(true)}
                  className="text-[var(--ui-text-secondary)] hover:text-[var(--ui-accent)]"
                >
                  {pickLocale(locale, 'Expandir todo', 'Expand all')}
                </button>
                <span className="text-[var(--ui-border-strong)]">·</span>
                <button
                  type="button"
                  onClick={() => setAllPillars(false)}
                  className="text-[var(--ui-text-secondary)] hover:text-[var(--ui-accent)]"
                >
                  {pickLocale(locale, 'Colapsar todo', 'Collapse all')}
                </button>
              </div>
            </div>

            {PILLAR_ORDER.map((pillar) => {
              const group = visibleModules.filter((mod) => mod.pillar === pillar);
              if (group.length === 0) return null;
              const isOpen = expandedPillars[pillar];
              const activeCount = group.filter((m) => m.status === 'active').length;

              return (
                <section key={pillar} className="surface-raised overflow-hidden rounded-md">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => togglePillar(pillar)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-[var(--ui-surface-elevated)]/60"
                  >
                    <div className="flex items-center gap-2.5">
                      <ChevronDown
                        className={`h-4 w-4 text-[var(--ui-accent)] transition-transform ${
                          isOpen ? 'rotate-0' : '-rotate-90'
                        }`}
                        strokeWidth={2}
                      />
                      <span className="font-display text-sm font-bold tracking-wide text-[var(--ui-text)]">
                        {translate(locale, `pillar.${pillar}`)}
                      </span>
                    </div>
                    <span className="font-mono-tech rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-2 py-0.5 text-[11px] text-[var(--ui-text-secondary)]">
                      {activeCount}/{group.length}
                    </span>
                  </button>

                  <div className="collapsible-grid" data-open={String(isOpen)}>
                    <div className="collapsible-inner">
                      <div className="border-t border-[var(--ui-border)]">
                        {group.map((mod) => (
                          <ModuleRow
                            key={mod.id}
                            mod={mod}
                            locale={locale}
                            onOpenModule={onOpenModule}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          {/* Right Operational Column */}
          <aside className="space-y-4">
            <div className="surface-raised rounded-md p-4">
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
                <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">
                  {pickLocale(
                    locale,
                    'Envía rumores o sucesos al buzón para convertirlos en noticias en La Voz del Conejo.',
                    "Send rumors or world events to draft articles in The Rabbit's Voice.",
                  )}
                </p>
              ) : (
                <ul className="space-y-2">
                  {campaign.editorialInbox.slice(0, 4).map((draft) => (
                    <li
                      key={draft.id}
                      className="border-b border-[var(--ui-border)] pb-2 last:border-b-0"
                    >
                      <p className="text-xs font-medium text-[var(--ui-text)]">{draft.headline}</p>
                      <button
                        type="button"
                        onClick={() => onOpenModule('newspaper')}
                        className="mt-1 text-[11px] font-medium text-[var(--ui-accent)] hover:underline"
                      >
                        {pickLocale(locale, 'Abrir en La Voz del Conejo', 'Open in Press')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="surface-raised rounded-md p-4">
              <div className="mb-3 flex items-center justify-between border-b border-[var(--ui-border)] pb-2">
                <span className="text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
                  {translate(locale, 'home.actionLog')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowLedgerModal(true)}
                  className="text-[11px] font-medium text-[var(--ui-accent)] hover:underline"
                >
                  {pickLocale(locale, 'Ver historial', 'View all')} ({campaign.actionLog.length})
                </button>
              </div>
              <ul className="space-y-2">
                {campaign.actionLog.slice(0, 5).map((entry) => (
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

      {/* Full Action Ledger Modal */}
      <Modal
        open={showLedgerModal}
        title={translate(locale, 'home.actionLog')}
        subtitle={`${campaign.name} · ${campaign.actionLog.length} registros`}
        size="md"
        onClose={() => setShowLedgerModal(false)}
      >
        <ul className="divide-y divide-[var(--ui-border)]">
          {campaign.actionLog.map((entry) => (
            <li key={entry.id} className="py-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[11px] font-semibold text-[var(--ui-accent)] uppercase">
                  {entry.sourceModule} · {entry.action}
                </span>
                <span className="font-mono-tech text-[10px] text-[var(--ui-text-muted)]">
                  {entry.timestamp.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
              <p className="mt-1 text-[var(--ui-text-secondary)]">{entry.summary}</p>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
