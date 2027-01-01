import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { CampaignService } from '@core/campaign/CampaignService';
import type { Campaign, EditorialDraft } from '@core/campaign/schemas';
import { pickLocale, translate, type SupportedLocale } from '@core/i18n/translations';
import type { WorkspaceMode } from '@core/registry/ModuleCatalog';
import { IndexedDBStorageAdapter } from '@core/storage/IndexedDBStorageAdapter';
import { DiceTrayWidget } from '@shared/ui/DiceTrayWidget';
import { ErrorBoundary } from '@shared/ui/ErrorBoundary';
import { Modal } from '@shared/ui/Modal';
import { ToastProvider, useToast } from '@shared/ui/ToastProvider';
import { HomeDashboard } from './HomeDashboard';
import { LAZY_MODULES, LazyRulesGuidesModule } from './moduleLoaders';
import { Navbar, type ActiveRoute } from './Navbar';
import { PlayerScreenView } from './PlayerScreenView';
import { SettingsLabView } from './SettingsLabView';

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
  const [diceModalOpen, setDiceModalOpen] = useState(false);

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
        <div className="surface-modal max-w-md rounded-md p-6 text-sm text-[var(--ui-text)]">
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
    activeRoute !== 'home' && activeRoute !== 'settings' && activeRoute !== 'guides'
      ? LAZY_MODULES[activeRoute]
      : undefined;

  return (
    <div className="flex h-screen min-h-0 flex-col overflow-hidden bg-[var(--ui-bg)] text-[var(--ui-text)]">
      <Navbar
        activeRoute={activeRoute}
        locale={locale}
        workspaceMode={workspaceMode}
        onNavigate={setActiveRoute}
        onChangeMode={setWorkspaceMode}
        onToggleLocale={() => setLocale((prev) => (prev === 'es' ? 'en' : 'es'))}
        onOpenDiceModal={() => setDiceModalOpen(true)}
        onOpenPlayerScreen={openPlayerScreen}
      />

      <main className="min-h-0 flex-1 overflow-hidden">
        <ErrorBoundary key={activeRoute} onReset={() => setActiveRoute('home')}>
          {activeRoute === 'home' && (
            <HomeDashboard
              campaign={activeCampaign}
              locale={locale}
              workspaceMode={workspaceMode}
              onOpenModule={(id) => setActiveRoute(id)}
              onOpenGuides={() => setActiveRoute('guides')}
              onAdvanceDate={handleAdvanceDate}
            />
          )}

          {activeRoute === 'guides' && (
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-sm text-[var(--ui-text-secondary)]">
                  Cargando ayudas de reglas...
                </div>
              }
            >
              <LazyRulesGuidesModule campaign={activeCampaign} locale={locale} />
            </Suspense>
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
        </ErrorBoundary>
      </main>

      <Modal
        open={diceModalOpen}
        title={pickLocale(locale, 'Bandeja de Dados', 'Dice Tray')}
        subtitle={pickLocale(
          locale,
          'Disponible desde cualquier herramienta · Motor criptográfico',
          'Available from any tool · Cryptographic RNG',
        )}
        size="sm"
        onClose={() => setDiceModalOpen(false)}
      >
        <DiceTrayWidget locale={locale} />
      </Modal>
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
