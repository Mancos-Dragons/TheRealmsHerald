import { useState } from 'react';
import {
  Activity,
  ChevronDown,
  Download,
  FlaskConical,
  FolderPlus,
  KeyRound,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { aiService } from '@core/ai/AIService';
import type { Campaign } from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { useToast } from '@shared/ui/ToastProvider';

interface SettingsLabViewProps {
  readonly campaigns: readonly Campaign[];
  readonly activeCampaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onCreateCampaign: (name: string) => Promise<void>;
  readonly onSwitchCampaign: (id: string) => Promise<void>;
  readonly onDeleteCampaign: (id: string) => Promise<void>;
  readonly onExportCampaign: () => void;
  readonly onImportCampaign: (file: File) => Promise<void>;
}

export function SettingsLabView({
  campaigns,
  activeCampaign,
  locale,
  onCreateCampaign,
  onSwitchCampaign,
  onDeleteCampaign,
  onExportCampaign,
  onImportCampaign,
}: SettingsLabViewProps) {
  const { notify } = useToast();
  const [newCampaignName, setNewCampaignName] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Campaign | null>(null);
  const [labOpen, setLabOpen] = useState(false);

  const summary = aiService.getConfigSummary();
  const [aiBaseUrl, setAiBaseUrl] = useState(summary.baseUrl || 'https://api.openai.com/v1');
  const [aiModel, setAiModel] = useState(summary.model || 'gpt-4o-mini');
  const [aiApiKey, setAiApiKey] = useState('');
  const [aiConfigured, setAiConfigured] = useState(summary.configured);

  const eventHistory = eventBus.getHistory();

  async function handleCreate(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (!newCampaignName.trim()) return;
    await onCreateCampaign(newCampaignName.trim());
    setNewCampaignName('');
  }

  function handleSaveSessionAI(e: React.FormEvent): void {
    e.preventDefault();
    try {
      aiService.saveSessionConfig({ baseUrl: aiBaseUrl, apiKey: aiApiKey, model: aiModel });
      setAiConfigured(true);
      setAiApiKey('');
      notify(
        pickLocale(
          locale,
          'IA configurada solo para esta sesión (no se guarda en disco ni localStorage).',
          'AI configured for this session only (never persisted to localStorage).',
        ),
        'success',
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Configuración de IA inválida.', 'error');
    }
  }

  function handleClearAI(): void {
    aiService.clearSessionConfig();
    setAiConfigured(false);
    setAiApiKey('');
    notify(pickLocale(locale, 'Clave de sesión eliminada.', 'Session key cleared.'), 'info');
  }

  return (
    <div className="surface-workbench h-full overflow-y-auto px-6 py-6 lg:px-10">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="surface-raised rounded-md p-5">
          <div className="flex items-center gap-2 text-[var(--ui-accent)]">
            <FlaskConical className="h-4 w-4" strokeWidth={1.75} />
            <span className="font-mono-tech text-xs tracking-wider uppercase">
              {pickLocale(locale, 'Ajustes de Campaña y Laboratorio', 'Campaign Settings & Lab')}
            </span>
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold text-[var(--ui-text)]">
            {pickLocale(locale, 'Persistencia, Seguridad y Diagnóstico', 'Storage, Security & Diagnostics')}
          </h1>
          <p className="mt-1 text-xs text-[var(--ui-text-secondary)]">
            {pickLocale(
              locale,
              'Administra tus campañas locales en IndexedDB, respaldos JSON validados y la configuración efímera de IA.',
              'Manage local IndexedDB campaigns, validated JSON backups, and ephemeral session AI settings.',
            )}
          </p>
        </header>

        {/* Multi-Campaign Manager */}
        <section className="surface-raised rounded-md p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
                {pickLocale(locale, 'Campañas Locales (IndexedDB)', 'Local Campaigns (IndexedDB)')}
              </h2>
              <p className="text-xs text-[var(--ui-text-muted)]">
                {pickLocale(locale, 'Todo se guarda offline en tu navegador.', 'Everything stays offline in your browser.')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExportCampaign}
                className="btn-slate inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                {pickLocale(locale, 'Exportar (.herald.json)', 'Export campaign')}
              </button>
              <label className="btn-slate inline-flex cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium">
                <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                {pickLocale(locale, 'Importar campaña', 'Import campaign')}
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void onImportCampaign(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          <form onSubmit={(e) => void handleCreate(e)} className="mb-4 flex gap-2">
            <input
              type="text"
              value={newCampaignName}
              onChange={(e) => setNewCampaignName(e.target.value)}
              placeholder={pickLocale(locale, 'Nombre de nueva campaña...', 'New campaign name...')}
              className="surface-recessed flex-1 rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
            <button
              type="submit"
              className="btn-brass inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold"
            >
              <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Crear', 'Create')}
            </button>
          </form>

          <ul className="surface-recessed divide-y divide-[var(--ui-border)] rounded">
            {campaigns.map((camp) => {
              const isCurrent = camp.id === activeCampaign.id;
              return (
                <li key={camp.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <span className="font-semibold text-[var(--ui-text)]">{camp.name}</span>
                    <span className="font-mono-tech ml-2.5 text-xs text-[var(--ui-text-muted)]">
                      {camp.currentDateIso}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isCurrent ? (
                      <span className="font-mono-tech rounded border border-[var(--ui-success)]/40 bg-[var(--ui-surface)] px-2 py-0.5 text-[11px] text-[var(--ui-success)]">
                        ACTIVA
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onSwitchCampaign(camp.id)}
                        className="btn-slate rounded px-3 py-1 text-xs font-medium"
                      >
                        {pickLocale(locale, 'Activar', 'Switch')}
                      </button>
                    )}
                    {campaigns.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPendingDelete(camp)}
                        className="btn-slate rounded p-1.5 text-[var(--ui-text-muted)] hover:border-[var(--ui-danger)] hover:text-[var(--ui-danger)]"
                        aria-label={`Eliminar ${camp.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Session-only BYOK AI Configuration */}
        <section className="surface-raised rounded-md p-5">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--ui-border)] pb-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
              <h2 className="font-display text-base font-bold text-[var(--ui-text)]">
                {pickLocale(locale, 'IA Opcional BYOK (Solo Sesión)', 'Optional BYOK AI (Session Only)')}
              </h2>
            </div>
            <span className="font-mono-tech inline-flex items-center gap-1 rounded border border-[var(--ui-success)]/40 bg-[var(--ui-input)] px-2 py-0.5 text-[11px] text-[var(--ui-success)]">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
              ISO 27001
            </span>
          </div>
          <p className="mb-4 text-xs leading-relaxed text-[var(--ui-text-secondary)]">
            {pickLocale(
              locale,
              'Las claves API nunca se guardan en localStorage ni en backups JSON. Se mantienen únicamente en memoria/sessionStorage hasta cerrar la pestaña.',
              'API keys are never saved to localStorage or JSON backups. They stay in memory/sessionStorage only until this tab closes.',
            )}
          </p>

          <form onSubmit={handleSaveSessionAI} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label htmlFor="ai-url" className="mb-1 block text-[11px] text-[var(--ui-text-secondary)]">
                Endpoint HTTPS
              </label>
              <input
                id="ai-url"
                type="url"
                required
                value={aiBaseUrl}
                onChange={(e) => setAiBaseUrl(e.target.value)}
                placeholder="https://api.openai.com/v1"
                className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
              />
            </div>
            <div>
              <label htmlFor="ai-model" className="mb-1 block text-[11px] text-[var(--ui-text-secondary)]">
                Modelo
              </label>
              <input
                id="ai-model"
                type="text"
                required
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                placeholder="gpt-4o-mini"
                className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
              />
            </div>
            <div>
              <label htmlFor="ai-key" className="mb-1 block text-[11px] text-[var(--ui-text-secondary)]">
                Clave API (sesión)
              </label>
              <input
                id="ai-key"
                type="password"
                required
                value={aiApiKey}
                onChange={(e) => setAiApiKey(e.target.value)}
                placeholder={aiConfigured ? '•••••••• (activa en sesión)' : 'sk-...'}
                className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
              />
            </div>
            <div className="flex items-center gap-2 pt-1 md:col-span-3">
              <button
                type="submit"
                className="btn-brass rounded px-4 py-2 text-xs font-semibold"
              >
                {pickLocale(locale, 'Guardar en esta sesión', 'Save for this session')}
              </button>
              {aiConfigured && (
                <button
                  type="button"
                  onClick={handleClearAI}
                  className="btn-slate rounded px-3.5 py-2 text-xs"
                >
                  {pickLocale(locale, 'Borrar clave de sesión', 'Clear session key')}
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Collapsible El Laboratorio: EventBus Live Inspector */}
        <section className="surface-raised overflow-hidden rounded-md">
          <button
            type="button"
            aria-expanded={labOpen}
            onClick={() => setLabOpen((prev) => !prev)}
            className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors duration-250 hover:bg-[var(--ui-surface-elevated)]/60"
          >
            <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-[var(--ui-text)]">
              <ChevronDown
                className={`h-4 w-4 text-[var(--ui-accent)] transition-transform duration-300 ${
                  labOpen ? 'rotate-0' : '-rotate-90'
                }`}
                strokeWidth={2}
              />
              <Activity className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
              {pickLocale(locale, 'El Laboratorio · Inspector EventBus', 'The Lab · EventBus Inspector')}
            </span>
            <span className="font-mono-tech rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-2 py-0.5 text-[11px] text-[var(--ui-text-muted)]">
              {eventHistory.length} eventos
            </span>
          </button>

          <div className="collapsible-grid" data-open={String(labOpen)}>
            <div className="collapsible-inner">
              <div className="border-t border-[var(--ui-border)] p-5">
                {eventHistory.length === 0 ? (
                  <p className="text-xs text-[var(--ui-text-muted)]">
                    {pickLocale(
                      locale,
                      'Todavía no se emitieron eventos de dominio en esta sesión.',
                      'No domain events emitted in this session yet.',
                    )}
                  </p>
                ) : (
                  <div className="surface-recessed max-h-56 overflow-y-auto rounded p-3 font-mono-tech text-[11px]">
                    {eventHistory.map((item) => (
                      <div
                        key={item.id}
                        className="border-b border-[var(--ui-border)] py-1.5 last:border-b-0"
                      >
                        <span className="text-[var(--ui-accent)]">{item.event}</span>{' '}
                        <span className="text-[var(--ui-text-muted)]">{item.timestamp}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={pickLocale(locale, 'Eliminar campaña local', 'Delete local campaign')}
        message={
          pendingDelete
            ? `¿Seguro que deseas eliminar "${pendingDelete.name}" de IndexedDB? Exporta un respaldo JSON antes si deseas conservarla.`
            : ''
        }
        confirmLabel={pickLocale(locale, 'Eliminar', 'Delete')}
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            void onDeleteCampaign(pendingDelete.id);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
}
