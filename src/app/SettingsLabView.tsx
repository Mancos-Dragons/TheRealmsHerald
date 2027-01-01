import { useState } from 'react';
import {
  Activity,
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
        pickLocale(locale, 'IA configurada solo para esta sesión (no se guarda en disco ni localStorage).', 'AI configured for this session only (never persisted to localStorage).'),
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
    <div className="h-full overflow-y-auto bg-[var(--ui-bg)] px-6 py-6 lg:px-10">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="border-b border-[var(--ui-border)] pb-4">
          <div className="flex items-center gap-2 text-[var(--ui-accent)]">
            <FlaskConical className="h-4 w-4" strokeWidth={1.75} />
            <span className="font-mono-tech text-xs tracking-wider uppercase">
              {pickLocale(locale, 'Ajustes de Campaña y Laboratorio', 'Campaign Settings & Lab')}
            </span>
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold text-[var(--ui-text)]">
            {pickLocale(locale, 'Persistencia, Seguridad y Diagnóstico', 'Storage, Security & Diagnostics')}
          </h1>
        </header>

        {/* Multi-Campaign Manager */}
        <section className="rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border)] pb-3">
            <h2 className="text-sm font-semibold text-[var(--ui-text)]">
              {pickLocale(locale, 'Campañas locales (IndexedDB)', 'Local Campaigns (IndexedDB)')}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onExportCampaign}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--ui-border-strong)] px-3 py-1.5 text-xs text-[var(--ui-text)] hover:border-[var(--ui-accent)]"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                {pickLocale(locale, 'Exportar campaña (.herald.json)', 'Export campaign')}
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[var(--ui-border-strong)] px-3 py-1.5 text-xs text-[var(--ui-text)] hover:border-[var(--ui-accent)]">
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
              className="flex-1 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-sm text-[var(--ui-text)]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded bg-[var(--ui-accent)] px-4 py-2 text-xs font-semibold text-[var(--ui-accent-ink)] hover:bg-[var(--ui-accent-hover)]"
            >
              <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Crear', 'Create')}
            </button>
          </form>

          <ul className="divide-y divide-[var(--ui-border)] rounded border border-[var(--ui-border)]">
            {campaigns.map((camp) => {
              const isCurrent = camp.id === activeCampaign.id;
              return (
                <li key={camp.id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                  <div>
                    <span className="font-medium text-[var(--ui-text)]">{camp.name}</span>
                    <span className="font-mono-tech ml-2 text-xs text-[var(--ui-text-muted)]">
                      {camp.currentDateIso}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isCurrent ? (
                      <span className="font-mono-tech text-xs text-[var(--ui-success)]">ACTIVA</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onSwitchCampaign(camp.id)}
                        className="rounded border border-[var(--ui-border-strong)] px-2.5 py-1 text-xs text-[var(--ui-text-secondary)] hover:border-[var(--ui-accent)] hover:text-[var(--ui-text)]"
                      >
                        {pickLocale(locale, 'Activar', 'Switch')}
                      </button>
                    )}
                    {campaigns.length > 1 && (
                      <button
                        type="button"
                        onClick={() => void onDeleteCampaign(camp.id)}
                        className="rounded border border-[var(--ui-border)] p-1 text-[var(--ui-text-muted)] hover:border-[var(--ui-danger)] hover:text-[var(--ui-danger)]"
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
        <section className="rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--ui-border)] pb-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
              <h2 className="text-sm font-semibold text-[var(--ui-text)]">
                {pickLocale(locale, 'IA Opcional BYOK (Solo Sesión)', 'Optional BYOK AI (Session Only)')}
              </h2>
            </div>
            <span className="font-mono-tech inline-flex items-center gap-1 text-xs text-[var(--ui-success)]">
              <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
              ISO 27001
            </span>
          </div>
          <p className="mb-4 text-xs leading-relaxed text-[var(--ui-text-secondary)]">
            {pickLocale(locale, 'Las claves API nunca se guardan en localStorage ni en backups JSON. Se mantienen únicamente en memoria/sessionStorage hasta cerrar la pestaña (en Oleada 4 se moverán a un proxy seguro en Cloudflare Workers).', 'API keys are never saved to localStorage or JSON backups. They stay in memory/sessionStorage only until this tab closes.')}
          </p>

          <form onSubmit={handleSaveSessionAI} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              type="url"
              required
              value={aiBaseUrl}
              onChange={(e) => setAiBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1"
              className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-xs text-[var(--ui-text)]"
            />
            <input
              type="text"
              required
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              placeholder="gpt-4o-mini"
              className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-xs text-[var(--ui-text)]"
            />
            <input
              type="password"
              required
              value={aiApiKey}
              onChange={(e) => setAiApiKey(e.target.value)}
              placeholder={aiConfigured ? '•••••••• (configurada en sesión)' : 'sk-...'}
              className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-xs text-[var(--ui-text)]"
            />
            <div className="flex items-center gap-2 md:col-span-3">
              <button
                type="submit"
                className="rounded bg-[var(--ui-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--ui-accent-ink)]"
              >
                {pickLocale(locale, 'Guardar en esta sesión', 'Save for this session')}
              </button>
              {aiConfigured && (
                <button
                  type="button"
                  onClick={handleClearAI}
                  className="rounded border border-[var(--ui-border-strong)] px-3 py-1.5 text-xs text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]"
                >
                  {pickLocale(locale, 'Borrar clave de sesión', 'Clear session key')}
                </button>
              )}
            </div>
          </form>
        </section>

        {/* El Laboratorio: EventBus Live Inspector */}
        <section className="rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--ui-border)] pb-2.5">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ui-text)]">
              <Activity className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
              {pickLocale(locale, 'El Laboratorio · Inspector EventBus', 'The Lab · EventBus Inspector')}
            </span>
            <span className="font-mono-tech text-xs text-[var(--ui-text-muted)]">
              {eventHistory.length} eventos
            </span>
          </div>
          {eventHistory.length === 0 ? (
            <p className="text-xs text-[var(--ui-text-muted)]">
              {pickLocale(locale, 'Todavía no se emitieron eventos en esta sesión.', 'No domain events emitted in this session yet.')}
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto rounded border border-[var(--ui-border)] bg-[var(--ui-input)] p-3 font-mono-tech text-[11px]">
              {eventHistory.map((item) => (
                <div key={item.id} className="border-b border-[var(--ui-border)] py-1.5 last:border-b-0">
                  <span className="text-[var(--ui-accent)]">{item.event}</span>{' '}
                  <span className="text-[var(--ui-text-muted)]">{item.timestamp}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
