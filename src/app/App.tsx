import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Compass,
  Globe,
  Home,
  MonitorPlay,
  Radio,
  ScrollText,
  Settings,
} from 'lucide-react';
import { CampaignService } from '@core/campaign/CampaignService';
import type { Campaign, EditorialDraft } from '@core/campaign/schemas';
import { translate, type SupportedLocale } from '@core/i18n/translations';
import type { ModuleId, WorkspaceMode } from '@core/registry/ModuleCatalog';
import { IndexedDBStorageAdapter } from '@core/storage/IndexedDBStorageAdapter';
import { ToastProvider, useToast } from '@shared/ui/ToastProvider';
import { HomeDashboard } from './HomeDashboard';
import { LAZY_MODULES } from './moduleLoaders';
import { PlayerScreenView } from './PlayerScreenView';
import { SettingsLabView } from './SettingsLabView';

type ActiveRoute = 'home' | 'settings' | ModuleId;

function isPlayerScreenWindow(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('view') === 'screen';
}

function AppWorkspace() {
  const { notify } = useToast();
  const campaignService = useMemo(() => new CampaignService(new IndexedDBStorageAdapter()), []);

  const [locale, setLocale] = useState<SupportedLocale>('es');
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('prep');
  const [activeRoute, setActiveRoute] = useState<ActiveRoute>('home');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [activeCampaign, setActiveCampaign] = useState<Campaign | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function boot(): Promise<void> {
      try {
        const result = await campaignService.bootstrap(window.localStorage);
        if (!isMounted) return;
        setCampaigns(result.campaigns);
        setActiveCampaign(result.activeCampaign);
        if (result.migratedFromLegacy) {
          notify(translate('es', 'security.migratedBanner'), 'success');
        }
        if (result.removedLegacyApiKey) {
          notify(translate('es', 'security.legacyKeyRemoved'), 'info');
        }
      } catch (error) {
        if (!isMounted) return;
        setBootError(error instanceof Error ? error.message : 'Error iniciando IndexedDB.');
      }
    }
    void boot();
    return () => {
      isMounted = false;
    };
  }, [campaignService, notify]);

  const handleSaveCampaign = useCallback(
    async (updated: Campaign, sourceModule: string) => {
      const saved = await campaignService.saveCampaign(updated, sourceModule);
      setActiveCampaign(saved);
      setCampaigns((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
    },
    [campaignService],
  );

  const handleQueueDraft = useCallback(
    async (draft: Omit<EditorialDraft, 'id' | 'createdAt'>) => {
      if (!activeCampaign) return;
      const saved = await campaignService.enqueueEditorialDraft(activeCampaign, draft);
      setActiveCampaign(saved);
      setCampaigns((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
    },
    [activeCampaign, campaignService],
  );

  async function handleAdvanceDate(deltaDays: number): Promise<void> {
    if (!activeCampaign) return;
    const saved = await campaignService.advanceDate(activeCampaign, deltaDays);
    setActiveCampaign(saved);
    setCampaigns((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
    notify(`Calendario actualizado a ${saved.currentDateIso}.`, 'info');
  }

  async function handleCreateCampaign(name: string): Promise<void> {
    const created = await campaignService.createCampaign(name);
    setActiveCampaign(created);
    setCampaigns((prev) => [created, ...prev]);
    notify(`Campaña "${created.name}" creada.`, 'success');
  }

  async function handleSwitchCampaign(id: string): Promise<void> {
    const target = await campaignService.switchCampaign(id);
    setActiveCampaign(target);
    notify(`Campaña activa: ${target.name}.`, 'info');
  }

  async function handleDeleteCampaign(id: string): Promise<void> {
    const remaining = await campaignService.deleteCampaign(id);
    setCampaigns(remaining);
    if (activeCampaign?.id === id && remaining[0]) {
      const switched = await campaignService.switchCampaign(remaining[0].id);
      setActiveCampaign(switched);
    }
  }

  function handleExportCampaign(): void {
    if (!activeCampaign) return;
    const json = campaignService.exportCampaignJson(activeCampaign);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${activeCampaign.name.replace(/\s+/g, '_')}.herald.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportCampaign(file: File): Promise<void> {
    try {
      const text = await file.text();
      const imported = await campaignService.importCampaignJson(text);
      setActiveCampaign(imported);
      setCampaigns((prev) => [imported, ...prev]);
      notify(`Campaña "${imported.name}" importada.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Archivo de campaña inválido.', 'error');
    }
  }

  function openPlayerScreen(): void {
    const screenUrl = `${window.location.origin}${window.location.pathname}?view=screen`;
    window.open(screenUrl, 'trh-player-screen', 'noopener,width=1280,height=800');
  }

  if (bootError) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--ui-bg)] p-6">
        <div className="max-w-md rounded border border-[var(--ui-danger)] bg-[var(--ui-surface)] p-6 text-sm text-[var(--ui-text)]">
          <p className="font-semibold text-[var(--ui-danger)]">Error de inicialización</p>
          <p className="mt-2 text-[var(--ui-text-secondary)]">{bootError}</p>
        </div>
      </div>
    );
  }

  if (!activeCampaign) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--ui-bg)] text-sm text-[var(--ui-text-secondary)]">
        Iniciando archivo de campañas IndexedDB...
      </div>
    );
  }

  const ActiveLazyModule =
    activeRoute !== 'home' && activeRoute !== 'settings' ? LAZY_MODULES[activeRoute] : undefined;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--ui-bg)] text-[var(--ui-text)]">
      {/* Top Operational Bar */}
      <header className="print-hidden flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveRoute('home')}
            className="flex items-center gap-2 text-left"
          >
            <ScrollText className="h-5 w-5 text-[var(--ui-accent)]" strokeWidth={1.75} />
            <span className="font-display text-base font-bold tracking-wide text-[var(--ui-text)]">
              {translate(locale, 'app.title')}
            </span>
          </button>

          <nav className="hidden items-center gap-1 border-l border-[var(--ui-border)] pl-3 md:flex">
            {(
              [
                ['home', translate(locale, 'nav.home'), Home],
                ['newspaper', translate(locale, 'tools.newspaper.title'), BookOpenCheck],
                ['rumors', translate(locale, 'tools.rumors.title'), Radio],
                ['documents', translate(locale, 'tools.documents.title'), ScrollText],
                ['flyers', translate(locale, 'tools.flyers.title'), Compass],
              ] as const
            ).map(([routeKey, label, Icon]) => (
              <button
                key={routeKey}
                type="button"
                onClick={() => setActiveRoute(routeKey)}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition ${
                  activeRoute === routeKey
                    ? 'bg-[var(--ui-surface-elevated)] text-[var(--ui-accent)]'
                    : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                {label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {/* Prep vs Live Switcher */}
          <div className="hidden rounded border border-[var(--ui-border)] bg-[var(--ui-input)] p-0.5 sm:flex">
            <button
              type="button"
              onClick={() => setWorkspaceMode('prep')}
              className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                workspaceMode === 'prep'
                  ? 'bg-[var(--ui-accent)] text-[var(--ui-accent-ink)]'
                  : 'text-[var(--ui-text-secondary)]'
              }`}
            >
              {translate(locale, 'mode.prep')}
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceMode('live')}
              className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                workspaceMode === 'live'
                  ? 'bg-[var(--ui-accent)] text-[var(--ui-accent-ink)]'
                  : 'text-[var(--ui-text-secondary)]'
              }`}
            >
              {translate(locale, 'mode.live')}
            </button>
          </div>

          <button
            type="button"
            onClick={openPlayerScreen}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--ui-border-strong)] px-2.5 py-1.5 text-xs text-[var(--ui-text-secondary)] hover:border-[var(--ui-accent)] hover:text-[var(--ui-text)]"
            title={translate(locale, 'nav.screen')}
          >
            <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden lg:inline">{translate(locale, 'nav.screen')}</span>
          </button>

          <button
            type="button"
            onClick={() => setLocale((prev) => (prev === 'es' ? 'en' : 'es'))}
            className="font-mono-tech inline-flex items-center gap-1 rounded border border-[var(--ui-border-strong)] px-2 py-1.5 text-xs text-[var(--ui-text-secondary)] uppercase hover:text-[var(--ui-text)]"
            aria-label="Cambiar idioma"
          >
            <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
            {locale}
          </button>

          <button
            type="button"
            onClick={() => setActiveRoute('settings')}
            className={`rounded border p-1.5 ${
              activeRoute === 'settings'
                ? 'border-[var(--ui-accent)] text-[var(--ui-accent)]'
                : 'border-[var(--ui-border-strong)] text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
            }`}
            aria-label={translate(locale, 'nav.settings')}
          >
            <Settings className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden">
        {activeRoute === 'home' && (
          <HomeDashboard
            campaign={activeCampaign}
            locale={locale}
            workspaceMode={workspaceMode}
            onOpenModule={(id) => setActiveRoute(id)}
            onAdvanceDate={handleAdvanceDate}
          />
        )}

        {activeRoute === 'settings' && (
          <SettingsLabView
            campaigns={campaigns}
            activeCampaign={activeCampaign}
            locale={locale}
            onCreateCampaign={handleCreateCampaign}
            onSwitchCampaign={handleSwitchCampaign}
            onDeleteCampaign={handleDeleteCampaign}
            onExportCampaign={handleExportCampaign}
            onImportCampaign={handleImportCampaign}
          />
        )}

        {ActiveLazyModule && (
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center text-sm text-[var(--ui-text-secondary)]">
                Cargando módulo...
              </div>
            }
          >
            <ActiveLazyModule
              campaign={activeCampaign}
              locale={locale}
              onSaveCampaign={handleSaveCampaign}
              onQueueDraft={handleQueueDraft}
            />
          </Suspense>
        )}
      </main>
    </div>
  );
}

export function App() {
  if (isPlayerScreenWindow()) {
    return <PlayerScreenView locale="es" />;
  }
  return (
    <ToastProvider>
      <AppWorkspace />
    </ToastProvider>
  );
}
