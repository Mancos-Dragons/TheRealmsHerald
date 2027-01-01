import { useMemo, useState } from 'react';
import { BookMarked, MonitorPlay, Search, ShieldAlert, X } from 'lucide-react';
import type { Campaign } from '@core/campaign/schemas';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { Modal } from '@shared/ui/Modal';
import { useToast } from '@shared/ui/ToastProvider';
import type { RuleCategoryId, RuleGuideEntry, RuleSystemId } from './data/rulesGuides';
import { filterRulesGuides } from './guidesSearch';

interface RulesGuidesModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
}

const SYSTEM_OPTIONS: ReadonlyArray<{ id: RuleSystemId | 'all'; es: string; en: string }> = [
  { id: 'all', es: 'Todos los sistemas', en: 'All systems' },
  { id: 'dnd5e', es: 'D&D 5e', en: 'D&D 5e' },
  { id: 'pf2e', es: 'Pathfinder 2e', en: 'Pathfinder 2e' },
  { id: 'universal', es: 'General / OSR', en: 'Universal / OSR' },
];

const CATEGORY_OPTIONS: ReadonlyArray<{ id: RuleCategoryId | 'all'; es: string; en: string }> = [
  { id: 'all', es: 'Todas', en: 'All' },
  { id: 'combat', es: 'Combate', en: 'Combat' },
  { id: 'actions', es: 'Acciones', en: 'Actions' },
  { id: 'exploration', es: 'Exploración y Sigilo', en: 'Exploration & Stealth' },
  { id: 'conditions', es: 'Estados', en: 'Conditions' },
  { id: 'rest', es: 'Descansos', en: 'Rests' },
];

const SYSTEM_BADGE_LABELS: Record<RuleSystemId, string> = {
  dnd5e: 'D&D 5e',
  pf2e: 'PF2e',
  universal: 'General',
};

export default function RulesGuidesModule({ campaign, locale }: RulesGuidesModuleProps) {
  const { notify } = useToast();
  const [query, setQuery] = useState('');
  const [system, setSystem] = useState<RuleSystemId | 'all'>('all');
  const [category, setCategory] = useState<RuleCategoryId | 'all'>('all');
  const [selectedRule, setSelectedRule] = useState<RuleGuideEntry | null>(null);

  const results = useMemo(
    () => filterRulesGuides({ query, system, category, locale }),
    [query, system, category, locale],
  );

  function handleProjectRule(entry: RuleGuideEntry): void {
    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'document',
      title: entry.title[locale],
      subtitle: entry.systems.map((s) => SYSTEM_BADGE_LABELS[s]).join(' · '),
      rawBody: [entry.summary[locale], '', ...entry.steps[locale]].join('\n'),
      themeClass: 'texture-clean font-royal',
    });
    notify(
      pickLocale(locale, 'Regla proyectada en Segunda Pantalla.', 'Rule projected to Second Screen.'),
      'success',
    );
  }

  return (
    <div className="surface-workbench h-full overflow-y-auto px-6 py-6 lg:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="surface-raised rounded-md p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono-tech text-xs tracking-wider text-[var(--ui-accent)] uppercase">
                <BookMarked className="h-3.5 w-3.5" strokeWidth={1.75} />
                {pickLocale(locale, 'Referencia Rápida en Mesa · Offline', 'Quick Table Reference · Offline')}
              </span>
              <h1 className="font-display mt-1 text-2xl font-bold text-[var(--ui-text)]">
                {pickLocale(locale, 'Ayudas y Mecánicas de Reglas', 'Rules & Mechanics Guides')}
              </h1>
              <p className="mt-1 text-xs text-[var(--ui-text-secondary)]">
                {pickLocale(
                  locale,
                  'Busca al instante cómo funcionan Sigilo, Ataque de oportunidad, Preparar acción, Cobertura o Movimiento.',
                  'Search instantly how Stealth, Opportunity Attacks, Ready, Cover, or Movement work.',
                )}
              </p>
            </div>
            <span className="font-mono-tech rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-1 text-xs text-[var(--ui-text-secondary)]">
              {results.length} {pickLocale(locale, 'reglas', 'rules')}
            </span>
          </div>

          {/* Search Bar + System & Category Filters */}
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ui-text-muted)]"
                strokeWidth={1.75}
              />
              <input
                type="search"
                aria-label={pickLocale(locale, 'Buscar regla o mecánica', 'Search rule or mechanic')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={pickLocale(
                  locale,
                  'Buscar: Sigilo, Ataque de oportunidad, Preparar acción, Cobertura, Concentración...',
                  'Search: Stealth, Opportunity Attack, Ready, Cover, Concentration...',
                )}
                className="surface-recessed w-full rounded py-2.5 pr-9 pl-9 text-sm text-[var(--ui-text)] placeholder:text-[var(--ui-text-muted)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SYSTEM_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSystem(opt.id)}
                  className={`rounded px-3 py-2 text-xs font-semibold ${
                    system === opt.id ? 'btn-brass' : 'btn-slate text-[var(--ui-text-secondary)]'
                  }`}
                >
                  {pickLocale(locale, opt.es, opt.en)}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--ui-border)] pt-3">
            {CATEGORY_OPTIONS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded border px-2.5 py-1 text-[11px] font-medium transition ${
                  category === cat.id
                    ? 'border-[var(--ui-accent)] bg-[var(--ui-accent)]/15 text-[var(--ui-accent-hover)]'
                    : 'border-[var(--ui-border)] bg-[var(--ui-input)] text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                }`}
              >
                {pickLocale(locale, cat.es, cat.en)}
              </button>
            ))}
          </div>
        </header>

        {/* Results Grid */}
        {results.length === 0 ? (
          <div className="surface-raised rounded-md p-10 text-center">
            <p className="text-sm font-medium text-[var(--ui-text)]">
              {pickLocale(locale, 'No se encontraron reglas para esa búsqueda.', 'No rules matched your search.')}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSystem('all');
                setCategory('all');
              }}
              className="btn-slate mt-3 rounded px-3 py-1.5 text-xs"
            >
              {pickLocale(locale, 'Restablecer filtros', 'Reset filters')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {results.map((entry) => (
              <article
                key={entry.id}
                className="surface-raised flex flex-col justify-between rounded-md p-4 transition hover:border-[var(--ui-accent)]"
              >
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
                    {entry.systems.map((sys) => (
                      <span
                        key={sys}
                        className="font-mono-tech rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-1.5 py-0.5 text-[10px] text-[var(--ui-accent)]"
                      >
                        {SYSTEM_BADGE_LABELS[sys]}
                      </span>
                    ))}
                  </div>
                  <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
                    {entry.title[locale]}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ui-text-secondary)]">
                    {entry.summary[locale]}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--ui-border)] pt-3">
                  <button
                    type="button"
                    onClick={() => setSelectedRule(entry)}
                    className="btn-slate rounded px-3 py-1.5 text-xs font-semibold text-[var(--ui-text)]"
                  >
                    {pickLocale(locale, 'Ver paso a paso', 'Open reference')}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleProjectRule(entry)}
                    className="rounded p-1.5 text-[var(--ui-text-secondary)] hover:text-[var(--ui-accent)]"
                    title={pickLocale(locale, 'Proyectar en Segunda Pantalla', 'Project to Second Screen')}
                    aria-label={pickLocale(locale, 'Proyectar regla', 'Project rule')}
                  >
                    <MonitorPlay className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Tactile Detail Modal */}
      <Modal
        open={selectedRule !== null}
        title={selectedRule ? selectedRule.title[locale] : ''}
        subtitle={
          selectedRule
            ? selectedRule.systems.map((s) => SYSTEM_BADGE_LABELS[s]).join(' · ')
            : undefined
        }
        size="lg"
        onClose={() => setSelectedRule(null)}
        footer={
          selectedRule ? (
            <>
              <button
                type="button"
                onClick={() => handleProjectRule(selectedRule)}
                className="btn-slate inline-flex items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-semibold"
              >
                <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
                {pickLocale(locale, 'Proyectar a jugadores', 'Project to players')}
              </button>
              <button
                type="button"
                onClick={() => setSelectedRule(null)}
                className="btn-brass rounded px-4 py-1.5 text-xs font-semibold"
              >
                {pickLocale(locale, 'Cerrar', 'Close')}
              </button>
            </>
          ) : undefined
        }
      >
        {selectedRule && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[var(--ui-text)]">
              {selectedRule.summary[locale]}
            </p>

            <div className="surface-recessed rounded p-4">
              <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-[var(--ui-accent)] uppercase">
                {pickLocale(locale, 'Procedimiento en mesa', 'Table procedure')}
              </h3>
              <ol className="space-y-2 text-sm leading-relaxed text-[var(--ui-text-secondary)]">
                {selectedRule.steps[locale].map((step) => (
                  <li key={step} className="tabular-nums">
                    {step}
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded border border-[var(--ui-accent)]/35 bg-[var(--ui-accent)]/8 p-3.5">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[var(--ui-accent-hover)]">
                <ShieldAlert className="h-3.5 w-3.5" strokeWidth={1.75} />
                {pickLocale(locale, 'Consejo rápido para el DM', 'Quick GM tip')}
              </div>
              <p className="text-xs leading-relaxed text-[var(--ui-text)]">
                {selectedRule.dmTips[locale]}
              </p>
            </div>

            {selectedRule.systemNotes && Object.keys(selectedRule.systemNotes).length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--ui-text-secondary)] uppercase">
                  {pickLocale(locale, 'Diferencias por sistema', 'System differences')}
                </h3>
                {(Object.entries(selectedRule.systemNotes) as Array<
                  [RuleSystemId, Record<SupportedLocale, string> | undefined]
                >).map(([sysKey, note]) =>
                  note ? (
                    <div
                      key={sysKey}
                      className="rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-mono-tech font-semibold text-[var(--ui-accent)]">
                        {SYSTEM_BADGE_LABELS[sysKey]}:{' '}
                      </span>
                      <span className="text-[var(--ui-text-secondary)]">{note[locale]}</span>
                    </div>
                  ) : null,
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
