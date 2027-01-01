import { useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  ChevronDown,
  Dices,
  Globe,
  Lock,
  MonitorPlay,
  ScrollText,
  Settings,
} from 'lucide-react';
import { pickLocale, translate, type SupportedLocale } from '@core/i18n/translations';
import {
  MODULE_CATALOG,
  type ModuleId,
  type ModulePillar,
  type WorkspaceMode,
} from '@core/registry/ModuleCatalog';

export type ActiveRoute = 'home' | 'settings' | 'guides' | ModuleId;

interface NavbarProps {
  readonly activeRoute: ActiveRoute;
  readonly locale: SupportedLocale;
  readonly workspaceMode: WorkspaceMode;
  readonly onNavigate: (route: ActiveRoute) => void;
  readonly onChangeMode: (mode: WorkspaceMode) => void;
  readonly onToggleLocale: () => void;
  readonly onOpenDiceModal: () => void;
  readonly onOpenPlayerScreen: () => void;
}

const PILLAR_MENUS: ReadonlyArray<{
  readonly pillar: ModulePillar;
  readonly esLabel: string;
  readonly enLabel: string;
}> = [
  { pillar: 'press', esLabel: 'Imprenta', enLabel: 'Press' },
  { pillar: 'live', esLabel: 'Mesa en Vivo', enLabel: 'Live Table' },
  { pillar: 'world', esLabel: 'Mundo Vivo', enLabel: 'Living World' },
  { pillar: 'characters', esLabel: 'Personajes', enLabel: 'Characters' },
];

export function Navbar({
  activeRoute,
  locale,
  workspaceMode,
  onNavigate,
  onChangeMode,
  onToggleLocale,
  onOpenDiceModal,
  onOpenPlayerScreen,
}: NavbarProps) {
  const [openMenu, setOpenMenu] = useState<ModulePillar | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent): void => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="print-hidden relative z-40 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
      <div ref={navRef} className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpenMenu(null);
            onNavigate('home');
          }}
          className="flex items-center gap-2 rounded px-1.5 py-1 text-left transition hover:bg-[var(--ui-surface-elevated)]"
        >
          <ScrollText className="h-5 w-5 text-[var(--ui-accent)]" strokeWidth={1.75} />
          <span className="font-display text-base font-bold tracking-wide text-[var(--ui-text)]">
            {translate(locale, 'app.title')}
          </span>
        </button>

        <nav className="hidden items-center gap-1 border-l border-[var(--ui-border)] pl-3 md:flex">
          {PILLAR_MENUS.map(({ pillar, esLabel, enLabel }) => {
            const tools = MODULE_CATALOG.filter((m) => m.pillar === pillar);
            const isMenuOpen = openMenu === pillar;
            const containsActive = tools.some((t) => t.id === activeRoute);

            return (
              <div key={pillar} className="relative">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={isMenuOpen}
                  onClick={() => setOpenMenu((prev) => (prev === pillar ? null : pillar))}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium transition ${
                    containsActive || isMenuOpen
                      ? 'bg-[var(--ui-surface-elevated)] text-[var(--ui-accent)] shadow-inner'
                      : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-elevated)]/60 hover:text-[var(--ui-text)]'
                  }`}
                >
                  {pickLocale(locale, esLabel, enLabel)}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${isMenuOpen ? 'rotate-180' : ''}`}
                    strokeWidth={1.75}
                  />
                </button>

                {isMenuOpen && (
                  <div
                    role="menu"
                    className="surface-modal absolute top-full left-0 mt-1.5 w-72 rounded-md p-1.5"
                  >
                    <div className="px-2.5 py-1.5 font-mono-tech text-[10px] tracking-wider text-[var(--ui-text-muted)] uppercase">
                      {translate(locale, `pillar.${pillar}`)}
                    </div>
                    {tools.map((tool) => {
                      const isActive = tool.status === 'active';
                      const isCurrent = activeRoute === tool.id;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          role="menuitem"
                          disabled={!isActive}
                          onClick={() => {
                            if (!isActive) return;
                            setOpenMenu(null);
                            onNavigate(tool.id);
                          }}
                          className={`flex w-full items-start justify-between gap-2 rounded px-2.5 py-2 text-left transition ${
                            isCurrent
                              ? 'bg-[var(--ui-accent)]/15 text-[var(--ui-accent-hover)]'
                              : isActive
                                ? 'text-[var(--ui-text)] hover:bg-[var(--ui-surface-elevated)]'
                                : 'cursor-not-allowed text-[var(--ui-text-muted)] opacity-60'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold">
                              {translate(locale, tool.titleKey)}
                            </div>
                            <div className="mt-0.5 line-clamp-1 text-[11px] text-[var(--ui-text-secondary)]">
                              {translate(locale, tool.descKey)}
                            </div>
                          </div>
                          {!isActive && (
                            <span className="font-mono-tech inline-flex shrink-0 items-center gap-0.5 rounded border border-[var(--ui-border)] px-1.5 py-0.5 text-[10px]">
                              <Lock className="h-2.5 w-2.5" />
                              O{tool.wave}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setOpenMenu(null);
              onNavigate('guides');
            }}
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition ${
              activeRoute === 'guides'
                ? 'bg-[var(--ui-surface-elevated)] text-[var(--ui-accent)] shadow-inner'
                : 'text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-elevated)]/60 hover:text-[var(--ui-text)]'
            }`}
          >
            <BookMarked className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Ayudas', 'Rules')}
          </button>
        </nav>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenDiceModal}
          className="btn-slate inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium"
          title={pickLocale(locale, 'Abrir bandeja de dados', 'Open dice tray')}
        >
          <Dices className="h-3.5 w-3.5 text-[var(--ui-accent)]" strokeWidth={1.75} />
          <span className="hidden xl:inline">{pickLocale(locale, 'Dados', 'Dice')}</span>
        </button>

        <div className="surface-recessed hidden rounded p-0.5 sm:flex">
          <button
            type="button"
            onClick={() => onChangeMode('prep')}
            className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
              workspaceMode === 'prep'
                ? 'btn-brass'
                : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
            }`}
          >
            {translate(locale, 'mode.prep')}
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('live')}
            className={`rounded px-2.5 py-1 text-[11px] font-semibold transition ${
              workspaceMode === 'live'
                ? 'btn-brass'
                : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
            }`}
          >
            {translate(locale, 'mode.live')}
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenPlayerScreen}
          className="btn-slate inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]"
          title={translate(locale, 'nav.screen')}
        >
          <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span className="hidden lg:inline">{translate(locale, 'nav.screen')}</span>
        </button>

        <button
          type="button"
          onClick={onToggleLocale}
          className="btn-slate font-mono-tech inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs text-[var(--ui-text-secondary)] uppercase hover:text-[var(--ui-text)]"
          aria-label="Cambiar idioma"
        >
          <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
          {locale}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className={`btn-slate rounded p-1.5 ${
            activeRoute === 'settings'
              ? 'border-[var(--ui-accent)] text-[var(--ui-accent)]'
              : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
          }`}
          aria-label={translate(locale, 'nav.settings')}
        >
          <Settings className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>
    </header>
  );
}
