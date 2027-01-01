import { useRef, useState } from 'react';
import {
  Download,
  FilePlus2,
  Inbox,
  MonitorPlay,
  Printer,
  Settings,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { aiService } from '@core/ai/AIService';
import { calculateEditionNumber } from '@core/calendar/DateSystem';
import { parseImportedNewspaperJson } from '@core/campaign/legacyMigrator';
import type {
  Campaign,
  CensorshipLevel,
  EditorialDraft,
  NewspaperConfig,
  NewspaperFont,
  NewspaperItem,
  NewspaperState,
  PaperTexture,
} from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { validateSafeImageUrl } from '@core/security/securityGuards';
import { readAndCompressImageFile } from '@core/storage/ImageAssetService';
import { printDiegeticElement } from '@shared/print/PrintService';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { ConfirmDialog } from '@shared/ui/ConfirmDialog';
import { Modal } from '@shared/ui/Modal';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';
import { NewspaperCanvas } from './NewspaperCanvas';
import {
  addItemToNewspaper,
  AIArticleResponseSchema,
  buildNewspaperAIPrompt,
  deleteItemFromNewspaper,
  EDITORIAL_TONES,
  getEditorPageNumbers,
  getOccupiedPageNumbers,
  moveNewspaperItem,
  type AIArticleKind,
  type EditorialToneId,
} from './newspaperLogic';

export interface NewspaperModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
}

interface EditorFormState {
  readonly editId: string | null;
  readonly editSourcePage: number;
  readonly type: NewspaperItem['type'];
  readonly size: NewspaperItem['size'];
  readonly specialStyle: NonNullable<NewspaperItem['specialStyle']>;
  readonly page: number;
  readonly title: string;
  readonly body: string;
  readonly image: string;
  readonly extra: string;
  readonly sealImage: string;
}

const INITIAL_FORM: EditorFormState = {
  editId: null,
  editSourcePage: 1,
  type: 'news',
  size: 'span-6',
  specialStyle: 'style-wanted',
  page: 1,
  title: '',
  body: '',
  image: '',
  extra: '',
  sealImage: '',
};

export default function NewspaperModule({
  campaign,
  locale,
  onSaveCampaign,
}: NewspaperModuleProps) {
  const { notify } = useToast();
  const printRef = useRef<HTMLDivElement | null>(null);
  const [form, setForm] = useState<EditorFormState>(INITIAL_FORM);
  const [zoom, setZoom] = useState(0.75);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const [aiKind, setAiKind] = useState<AIArticleKind>('news');
  const [aiToneId, setAiToneId] = useState<EditorialToneId>('chronicle');
  const [aiToneNote, setAiToneNote] = useState('');
  const [aiTopic, setAiTopic] = useState('');
  const [aiTown, setAiTown] = useState('');
  const [aiCharacter, setAiCharacter] = useState('');
  const [aiMaxChars, setAiMaxChars] = useState(400);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);

  const newspaper = campaign.newspaper;
  const editorPages = getEditorPageNumbers(newspaper.itemsByPage);
  const occupiedPages = getOccupiedPageNumbers(newspaper.itemsByPage);
  const editionNumber = calculateEditionNumber(
    newspaper.config.baseDate,
    newspaper.config.currentDate,
    newspaper.config.frequency,
    newspaper.config.manualEdition,
  );

  async function saveNewspaperState(
    nextNewspaper: NewspaperState,
    nextInbox: EditorialDraft[] = campaign.editorialInbox,
  ): Promise<void> {
    await onSaveCampaign(
      { ...campaign, newspaper: nextNewspaper, editorialInbox: nextInbox },
      'newspaper',
    );
  }

  async function handleFormSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (!form.title.trim() && !form.body.trim()) return;

    const item: NewspaperItem = {
      id: form.editId ?? `news-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: form.type,
      title: form.title.trim(),
      body: form.body,
      size: form.type === 'special' ? 'span-12' : form.size,
      image: validateSafeImageUrl(form.image) ?? '',
      specialStyle: form.type === 'special' ? form.specialStyle : null,
      extra: form.type === 'special' ? form.extra.trim() || null : null,
      sealIcon: null,
      sealImage: form.type === 'special' ? validateSafeImageUrl(form.sealImage) : null,
    };

    const baseState = form.editId
      ? deleteItemFromNewspaper(newspaper, form.editSourcePage, form.editId)
      : newspaper;
    const updated = addItemToNewspaper(baseState, form.type === 'special' ? 1 : form.page, item);
    await saveNewspaperState(updated);
    setForm(INITIAL_FORM);
  }

  async function handleDeleteEditing(): Promise<void> {
    if (!form.editId) return;
    await saveNewspaperState(deleteItemFromNewspaper(newspaper, form.editSourcePage, form.editId));
    setForm(INITIAL_FORM);
  }

  function handleSelectItem(item: NewspaperItem, pageNumber: number): void {
    setForm({
      editId: item.id,
      editSourcePage: pageNumber,
      type: item.type,
      size: item.size,
      specialStyle: item.specialStyle ?? 'style-wanted',
      page: pageNumber,
      title: item.title,
      body: item.body,
      image: item.image ?? '',
      extra: item.extra ?? '',
      sealImage: item.sealImage ?? '',
    });
  }

  async function handleAdoptDraft(draft: EditorialDraft): Promise<void> {
    const item: NewspaperItem = {
      id: `news-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: draft.suggestedType,
      title: draft.headline,
      body: draft.body,
      size: 'span-6',
      image: '',
      specialStyle: null,
      extra: null,
      sealIcon: null,
      sealImage: null,
    };
    const updatedNews = addItemToNewspaper(newspaper, 1, item);
    const remainingInbox = campaign.editorialInbox.filter((entry) => entry.id !== draft.id);
    await saveNewspaperState(updatedNews, remainingInbox);
    notify(pickLocale(locale, 'Borrador incorporado a la página 1.', 'Draft added to page 1.'), 'success');
  }

  async function handleAIGenerate(): Promise<void> {
    if (!aiService.isConfigured()) {
      notify(
        pickLocale(
          locale,
          'Configura tu clave de sesión BYOK en Ajustes y Lab para usar el asistente IA.',
          'Configure session-only BYOK in Settings & Lab to use the AI assistant.',
        ),
        'info',
      );
      return;
    }

    setIsGeneratingAI(true);
    try {
      const { systemPrompt, userPrompt } = buildNewspaperAIPrompt({
        kind: aiKind,
        censorship: newspaper.config.censorship,
        toneId: aiToneId,
        toneNote: aiToneNote,
        maxChars: aiMaxChars,
        topic: aiTopic,
        town: aiTown,
        character: aiCharacter,
      });
      const parsed = await aiService.generateJson(systemPrompt, userPrompt, AIArticleResponseSchema);
      const isSpecial = aiKind === 'wanted' || aiKind === 'decree' || aiKind === 'obituary';
      setForm((prev) => ({
        ...prev,
        type: isSpecial ? 'special' : aiKind === 'ad' ? 'ad' : 'news',
        specialStyle:
          aiKind === 'decree'
            ? 'style-decree'
            : aiKind === 'obituary'
              ? 'style-obituary'
              : 'style-wanted',
        title: parsed.title,
        body: parsed.body,
        extra: parsed.extra ?? '',
      }));
      setAiModalOpen(false);
      notify(pickLocale(locale, 'Borrador redactado con IA.', 'Draft generated.'), 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Error generando con IA.', 'error');
    } finally {
      setIsGeneratingAI(false);
    }
  }

  async function handleUploadImage(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      const compressed = await readAndCompressImageFile(file);
      setForm((prev) => ({ ...prev, image: compressed }));
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Imagen rechazada.', 'error');
    }
  }

  function handleExportJson(): void {
    const payload = JSON.stringify(
      {
        meta: { version: '1.0.0', app: "The Realm's Herald" },
        config: newspaper.config,
        items: newspaper.itemsByPage,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `LaVozDelConejo_Ed${editionNumber}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportJson(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      const imported = parseImportedNewspaperJson(await file.text());
      await saveNewspaperState(imported);
      notify(pickLocale(locale, 'Edición importada y validada.', 'Edition imported.'), 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Archivo JSON inválido.', 'error');
    }
  }

  async function handlePrint(): Promise<void> {
    if (!printRef.current) return;
    await printDiegeticElement({
      title: `${newspaper.config.name} — Ed. ${editionNumber}`,
      sourceElement: printRef.current,
    });
    eventBus.emit('handout.published', {
      campaignId: campaign.id,
      sourceModule: 'newspaper',
      title: `${newspaper.config.name} (Ed. ${editionNumber})`,
      summary: `Edición #${editionNumber} (${occupiedPages.length} pág. con contenido) enviada a impresión.`,
    });
  }

  function handleProjectFrontPage(): void {
    const leadItem = (newspaper.itemsByPage['1'] ?? [])[0];
    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'newspaper',
      title: leadItem ? leadItem.title : newspaper.config.name,
      subtitle: `${newspaper.config.name} · Ed. ${editionNumber} · ${newspaper.config.price}`,
      rawBody: leadItem ? leadItem.body : newspaper.config.subtitle,
      imageUrl: leadItem?.image || undefined,
      themeClass: `${newspaper.config.texture} ${newspaper.config.fontTheme}`,
    });
    notify(pickLocale(locale, 'Portada proyectada en Segunda Pantalla.', 'Front page projected.'), 'success');
  }

  async function updateConfig(patch: Partial<NewspaperConfig>): Promise<void> {
    await saveNewspaperState({ ...newspaper, config: { ...newspaper.config, ...patch } });
  }

  return (
    <>
      <ToolWorkspaceLayout
        sidebarWidthClass="lg:grid-cols-[385px_minmax(0,1fr)]"
        sidebarHeader={
          <div className="flex items-center justify-between gap-2 px-5 py-3.5">
            <div className="min-w-0">
              <span className="font-mono-tech text-[11px] tracking-wider text-[var(--ui-accent)] uppercase">
                Ed. {editionNumber} · {occupiedPages.length}{' '}
                {pickLocale(locale, 'pág. imprimibles', 'printable pg.')}
              </span>
              <h1 className="font-display truncate text-lg font-bold text-[var(--ui-text)]">
                {newspaper.config.name}
              </h1>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAiModalOpen(true)}
                className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium"
                title={pickLocale(locale, 'Asistente de redacción IA', 'AI Assistant')}
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--ui-accent)]" strokeWidth={1.75} />
                IA
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="btn-slate rounded p-1.5 text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]"
                aria-label="Ajustes del periódico"
              >
                <Settings className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        }
        sidebarBody={
          <div className="space-y-4">
            {campaign.editorialInbox.length > 0 && (
              <div className="surface-recessed rounded border-[var(--ui-accent)]/40 p-3">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--ui-accent)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Inbox className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {pickLocale(locale, 'Buzón de Redacción', 'Editorial Inbox')}
                  </span>
                  <span className="font-mono-tech">{campaign.editorialInbox.length}</span>
                </div>
                <div className="space-y-1.5">
                  {campaign.editorialInbox.slice(0, 3).map((draft) => (
                    <div
                      key={draft.id}
                      className="flex items-center justify-between gap-2 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2.5 py-1.5"
                    >
                      <span className="truncate text-xs text-[var(--ui-text)]">{draft.headline}</span>
                      <button
                        type="button"
                        onClick={() => void handleAdoptDraft(draft)}
                        className="btn-brass shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold"
                      >
                        {pickLocale(locale, 'Añadir', 'Add')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleFormSubmit(e)} className="space-y-3">
              <div className="surface-recessed grid grid-cols-3 gap-1 rounded p-1">
                {(
                  [
                    ['news', pickLocale(locale, 'Noticia', 'News')],
                    ['ad', pickLocale(locale, 'Anuncio', 'Ad')],
                    ['special', pickLocale(locale, 'Portada', 'Cover')],
                  ] as const
                ).map(([kind, label]) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        type: kind,
                        size: kind === 'special' ? 'span-12' : kind === 'ad' ? 'span-4' : 'span-6',
                      }))
                    }
                    className={`rounded py-1.5 text-xs font-semibold transition ${
                      form.type === kind
                        ? 'btn-brass'
                        : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="news-headline" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                  {pickLocale(locale, 'Titular / Nombre', 'Headline / Name')}
                </label>
                <input
                  id="news-headline"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder={pickLocale(locale, 'Ej: Desaparece la campana del consejo', 'Headline...')}
                  className="surface-recessed w-full rounded px-3 py-2 text-sm font-semibold text-[var(--ui-text)]"
                />
              </div>

              {form.type !== 'special' ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="news-size" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                      {pickLocale(locale, 'Columnas', 'Width')}
                    </label>
                    <select
                      id="news-size"
                      value={form.size}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, size: e.target.value as NewspaperItem['size'] }))
                      }
                      className="surface-recessed w-full rounded px-2 py-2 text-xs text-[var(--ui-text)]"
                    >
                      {form.type === 'news' ? (
                        <>
                          <option value="span-12">Portada (12 col.)</option>
                          <option value="span-8">Destacada (8 col.)</option>
                          <option value="span-6">Estándar (6 col.)</option>
                          <option value="span-4">Columna (4 col.)</option>
                          <option value="span-3">Breve (3 col.)</option>
                        </>
                      ) : (
                        <>
                          <option value="span-3">Caja Pequeña</option>
                          <option value="span-4">Caja Mediana</option>
                          <option value="span-6">Caja Grande</option>
                          <option value="banner">Zócalo Inferior</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="news-page" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                      {pickLocale(locale, 'Página', 'Page')}
                    </label>
                    <select
                      id="news-page"
                      value={form.page}
                      onChange={(e) => setForm((prev) => ({ ...prev, page: Number(e.target.value) }))}
                      className="surface-recessed font-mono-tech w-full rounded px-2 py-2 text-xs text-[var(--ui-text)]"
                    >
                      {editorPages.map((num) => (
                        <option key={num} value={num}>
                          {pickLocale(locale, `Página ${num}`, `Page ${num}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="surface-recessed space-y-2.5 rounded p-3">
                  <select
                    aria-label="Plantilla especial"
                    value={form.specialStyle}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        specialStyle: e.target.value as NonNullable<NewspaperItem['specialStyle']>,
                      }))
                    }
                    className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                  >
                    <option value="style-wanted">Cartel de Se Busca (Pág. 1)</option>
                    <option value="style-decree">Decreto Oficial (Pág. 1)</option>
                    <option value="style-obituary">Obituario Solemne (Pág. 1)</option>
                  </select>
                  <input
                    type="text"
                    value={form.extra}
                    onChange={(e) => setForm((prev) => ({ ...prev, extra: e.target.value }))}
                    placeholder="Recompensa / Firma / Familia..."
                    className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="news-image" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                  {pickLocale(locale, 'Imagen (URL HTTPS o subir)', 'Image (HTTPS URL or upload)')}
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="news-image"
                    type="text"
                    value={form.image}
                    onChange={(e) => setForm((prev) => ({ ...prev, image: e.target.value }))}
                    placeholder="https://..."
                    className="surface-recessed flex-1 rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                  />
                  <label className="btn-slate flex cursor-pointer items-center rounded px-2.5">
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void handleUploadImage(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="news-body" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                  {pickLocale(locale, 'Contenido (*negrita* soportada)', 'Content (*bold* supported)')}
                </label>
                <textarea
                  id="news-body"
                  rows={5}
                  value={form.body}
                  onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
                  className="surface-recessed w-full rounded px-3 py-2 text-sm leading-relaxed text-[var(--ui-text)]"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="btn-brass flex-1 rounded py-2 text-xs font-semibold tracking-wide uppercase"
                >
                  {form.editId
                    ? pickLocale(locale, 'Guardar cambios', 'Save changes')
                    : pickLocale(locale, 'Añadir artículo', 'Add article')}
                </button>
                {form.editId && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleDeleteEditing()}
                      className="rounded border border-[var(--ui-danger)] px-3 text-[var(--ui-danger)] hover:bg-[var(--ui-danger)] hover:text-white"
                      aria-label="Eliminar artículo"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setForm(INITIAL_FORM)}
                      className="btn-slate rounded px-3 text-xs"
                    >
                      {pickLocale(locale, 'Cancelar', 'Cancel')}
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        }
        sidebarFooter={
          <div className="grid grid-cols-5 gap-1 p-2">
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="flex flex-col items-center gap-1 rounded py-1.5 text-[10px] text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-elevated)] hover:text-[var(--ui-text)]"
            >
              <FilePlus2 className="h-4 w-4" strokeWidth={1.75} />
              Nuevo
            </button>
            <label className="flex cursor-pointer flex-col items-center gap-1 rounded py-1.5 text-[10px] text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-elevated)] hover:text-[var(--ui-text)]">
              <Upload className="h-4 w-4" strokeWidth={1.75} />
              Importar
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  void handleImportJson(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={handleExportJson}
              className="flex flex-col items-center gap-1 rounded py-1.5 text-[10px] text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-elevated)] hover:text-[var(--ui-text)]"
            >
              <Download className="h-4 w-4" strokeWidth={1.75} />
              JSON
            </button>
            <button
              type="button"
              onClick={handleProjectFrontPage}
              className="flex flex-col items-center gap-1 rounded py-1.5 text-[10px] text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-elevated)] hover:text-[var(--ui-text)]"
            >
              <MonitorPlay className="h-4 w-4" strokeWidth={1.75} />
              Pantalla
            </button>
            <button
              type="button"
              onClick={() => void handlePrint()}
              className="btn-brass flex flex-col items-center gap-1 rounded py-1.5 text-[10px] font-semibold"
            >
              <Printer className="h-4 w-4" strokeWidth={1.75} />
              PDF
            </button>
          </div>
        }
        stageToolbar={
          <>
            <span className="font-mono-tech text-xs text-[var(--ui-text-muted)] uppercase">
              {pickLocale(
                locale,
                'Clic para editar · Arrastra entre páginas · Hojas vacías excluidas del PDF',
                'Click to edit · Drag across pages · Blank pages excluded from PDF',
              )}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
                className="btn-slate rounded px-2 py-0.5 text-xs"
              >
                -
              </button>
              <span className="font-mono-tech w-11 text-center text-xs text-[var(--ui-text)]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
                className="btn-slate rounded px-2 py-0.5 text-xs"
              >
                +
              </button>
            </div>
          </>
        }
        stageContent={
          <div className="p-8">
            <div ref={printRef} style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}>
              <NewspaperCanvas
                itemsByPage={newspaper.itemsByPage}
                config={newspaper.config}
                calendarPreset={campaign.calendarPreset}
                locale={locale}
                editionNumber={editionNumber}
                editorPages={editorPages}
                selectedItemId={form.editId}
                onSelectItem={handleSelectItem}
                onMoveItem={(from, to, id) =>
                  void saveNewspaperState(moveNewspaperItem(newspaper, from, to, id))
                }
              />
            </div>
          </div>
        }
      />

      {/* Newspaper Settings Modal */}
      <Modal
        open={settingsOpen}
        title={pickLocale(locale, 'Ajustes de la Gaceta', 'Gazette Settings')}
        subtitle={pickLocale(locale, 'Identidad, estética editorial y nivel de censura', 'Identity, print aesthetic, and censorship level')}
        size="md"
        onClose={() => setSettingsOpen(false)}
        footer={
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="btn-brass rounded px-4 py-1.5 text-xs font-semibold"
          >
            {pickLocale(locale, 'Listo', 'Done')}
          </button>
        }
      >
        <div className="space-y-3 text-xs">
          <div>
            <label htmlFor="cfg-name" className="mb-1 block text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Nombre del periódico', 'Newspaper name')}
            </label>
            <input
              id="cfg-name"
              type="text"
              value={newspaper.config.name}
              onChange={(e) => void updateConfig({ name: e.target.value })}
              className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cfg-sub" className="mb-1 block text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Subtítulo', 'Subtitle')}
              </label>
              <input
                id="cfg-sub"
                type="text"
                value={newspaper.config.subtitle}
                onChange={(e) => void updateConfig({ subtitle: e.target.value })}
                className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
              />
            </div>
            <div>
              <label htmlFor="cfg-price" className="mb-1 block text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Precio', 'Price')}
              </label>
              <input
                id="cfg-price"
                type="text"
                value={newspaper.config.price}
                onChange={(e) => void updateConfig({ price: e.target.value })}
                className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="cfg-texture" className="mb-1 block text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Papel', 'Paper')}
              </label>
              <select
                id="cfg-texture"
                value={newspaper.config.texture}
                onChange={(e) => void updateConfig({ texture: e.target.value as PaperTexture })}
                className="surface-recessed w-full rounded px-2.5 py-2 text-xs text-[var(--ui-text)]"
              >
                <option value="texture-clean">Pergamino Real</option>
                <option value="texture-gritty">Panfleto Sucio</option>
                <option value="texture-magic">Hoja Arcana</option>
              </select>
            </div>
            <div>
              <label htmlFor="cfg-font" className="mb-1 block text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Tipografía', 'Typography')}
              </label>
              <select
                id="cfg-font"
                value={newspaper.config.fontTheme}
                onChange={(e) => void updateConfig({ fontTheme: e.target.value as NewspaperFont })}
                className="surface-recessed w-full rounded px-2.5 py-2 text-xs text-[var(--ui-text)]"
              >
                <option value="font-royal">Corte Real</option>
                <option value="font-common">Imprenta Común</option>
                <option value="font-arcane">Grimorio</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="cfg-censorship" className="mb-1 block text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Nivel de Censura Editorial', 'Editorial Censorship')}
            </label>
            <select
              id="cfg-censorship"
              value={newspaper.config.censorship}
              onChange={(e) => void updateConfig({ censorship: e.target.value as CensorshipLevel })}
              className="surface-recessed w-full rounded px-2.5 py-2 text-xs text-[var(--ui-text)]"
            >
              <option value="none">Ninguna (Verdad objetiva)</option>
              <option value="low">Baja (Suavizar detalles)</option>
              <option value="medium">Media (Proteger a la guardia)</option>
              <option value="high">Alta (Sesgo oficialista)</option>
              <option value="extreme">Extrema (Propaganda total)</option>
            </select>
          </div>
        </div>
      </Modal>

      {/* Standardized AI Assistant Modal */}
      <Modal
        open={aiModalOpen}
        title={pickLocale(locale, 'Asistente de Redacción IA', 'AI Writing Assistant')}
        subtitle={pickLocale(
          locale,
          'Tonos editoriales estandarizados + nivel de censura activo',
          'Standardized editorial tones + active censorship policy',
        )}
        size="md"
        onClose={() => setAiModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setAiModalOpen(false)}
              className="btn-slate rounded px-3.5 py-1.5 text-xs"
            >
              {pickLocale(locale, 'Cancelar', 'Cancel')}
            </button>
            <button
              type="button"
              disabled={isGeneratingAI}
              onClick={() => void handleAIGenerate()}
              className="btn-brass rounded px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              {isGeneratingAI
                ? pickLocale(locale, 'Redactando...', 'Drafting...')
                : pickLocale(locale, 'Generar borrador', 'Generate draft')}
            </button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ai-kind" className="mb-1 block text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Tipo de pieza', 'Piece type')}
              </label>
              <select
                id="ai-kind"
                value={aiKind}
                onChange={(e) => setAiKind(e.target.value as AIArticleKind)}
                className="surface-recessed w-full rounded px-2.5 py-2 text-xs text-[var(--ui-text)]"
              >
                <option value="news">Noticia</option>
                <option value="ad">Anuncio</option>
                <option value="wanted">Se Busca</option>
                <option value="decree">Decreto</option>
                <option value="obituary">Obituario</option>
              </select>
            </div>
            <div>
              <label htmlFor="ai-chars" className="mb-1 block text-[var(--ui-text-secondary)]">
                {pickLocale(locale, 'Extensión máx. (caracteres)', 'Max length (chars)')}
              </label>
              <input
                id="ai-chars"
                type="number"
                min={100}
                max={2000}
                step={50}
                value={aiMaxChars}
                onChange={(e) => setAiMaxChars(Number(e.target.value) || 400)}
                className="surface-recessed font-mono-tech w-full rounded px-2.5 py-2 text-xs text-[var(--ui-text)]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ai-tone-std" className="mb-1 block text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Tono de redacción estandarizado', 'Standardized editorial tone')}
            </label>
            <select
              id="ai-tone-std"
              value={aiToneId}
              onChange={(e) => setAiToneId(e.target.value as EditorialToneId)}
              className="surface-recessed w-full rounded px-2.5 py-2 text-xs text-[var(--ui-text)]"
            >
              {EDITORIAL_TONES.map((spec) => (
                <option key={spec.id} value={spec.id}>
                  {spec.label[locale]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ai-topic" className="mb-1 block text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Tema o suceso', 'Topic or event')}
            </label>
            <input
              id="ai-topic"
              type="text"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder={pickLocale(locale, 'Ej: Robo en la casa de subastas', 'e.g. Auction house heist')}
              className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={aiTown}
              onChange={(e) => setAiTown(e.target.value)}
              placeholder={pickLocale(locale, 'Ciudad / Pueblo', 'Town / City')}
              className="surface-recessed rounded px-3 py-2 text-xs text-[var(--ui-text)]"
            />
            <input
              type="text"
              value={aiCharacter}
              onChange={(e) => setAiCharacter(e.target.value)}
              placeholder={pickLocale(locale, 'Personaje implicado', 'Character involved')}
              className="surface-recessed rounded px-3 py-2 text-xs text-[var(--ui-text)]"
            />
          </div>

          <input
            type="text"
            value={aiToneNote}
            onChange={(e) => setAiToneNote(e.target.value)}
            placeholder={pickLocale(locale, 'Matiz opcional (ej. mencionar al Gremio de Magos)', 'Optional nuance note...')}
            className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmClearOpen}
        title={pickLocale(locale, 'Nueva edición en blanco', 'Start blank edition')}
        message={pickLocale(
          locale,
          'Se vaciarán los artículos actuales de esta edición. La configuración de la gaceta se conservará.',
          'Current articles in this edition will be cleared while keeping newspaper settings.',
        )}
        confirmLabel={pickLocale(locale, 'Vaciar edición', 'Clear edition')}
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setConfirmClearOpen(false);
          setForm(INITIAL_FORM);
          void saveNewspaperState({ ...newspaper, itemsByPage: { '1': [] } });
        }}
      />
    </>
  );
}
