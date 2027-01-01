import { useRef, useState } from 'react';
import {
  Crown,
  Feather,
  Flame,
  MonitorPlay,
  Plus,
  Printer,
  ScrollText,
  Shield,
  Skull,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  createDefaultDocument,
  type Campaign,
  type DocumentItem,
  type PaperTexture,
} from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { readAndCompressImageFile } from '@core/storage/ImageAssetService';
import { printDiegeticElement } from '@shared/print/PrintService';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { SafeHtml } from '@shared/ui/SafeHtml';
import { useToast } from '@shared/ui/ToastProvider';

export interface DocumentsModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
}

const SEAL_ICONS = {
  crown: Crown,
  scroll: ScrollText,
  shield: Shield,
  flame: Flame,
  skull: Skull,
  feather: Feather,
} as const;

export default function DocumentsModule({
  campaign,
  locale,
  onSaveCampaign,
}: DocumentsModuleProps) {
  const { notify } = useToast();
  const printRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(0.75);

  const items = campaign.documents.items;
  const activeDoc =
    items.find((doc) => doc.id === campaign.documents.activeDocumentId) ?? items[0] ?? null;

  async function persistDocuments(nextItems: DocumentItem[], nextActiveId: string | null): Promise<void> {
    await onSaveCampaign(
      {
        ...campaign,
        documents: {
          activeDocumentId: nextActiveId,
          items: nextItems,
        },
      },
      'documents',
    );
  }

  async function updateActiveDocument(patch: Partial<DocumentItem>): Promise<void> {
    if (!activeDoc) return;
    const updatedDoc: DocumentItem = {
      ...activeDoc,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const nextItems = items.map((doc) => (doc.id === updatedDoc.id ? updatedDoc : doc));
    await persistDocuments(nextItems, updatedDoc.id);
  }

  async function handleCreateDocument(): Promise<void> {
    const fresh = createDefaultDocument();
    await persistDocuments([fresh, ...items], fresh.id);
    notify(pickLocale(locale, 'Nuevo documento creado.', 'New document created.'), 'success');
  }

  async function handleDeleteDocument(): Promise<void> {
    if (!activeDoc || items.length <= 1) {
      notify(
        pickLocale(locale, 'Debe quedar al menos un documento en el archivo.', 'At least one document must remain in the archive.'),
        'info',
      );
      return;
    }
    const nextItems = items.filter((doc) => doc.id !== activeDoc.id);
    await persistDocuments(nextItems, nextItems[0]?.id ?? null);
  }

  async function handleSealUpload(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      const dataUrl = await readAndCompressImageFile(file);
      await updateActiveDocument({ customSealImage: dataUrl });
      notify(pickLocale(locale, 'Sello personalizado cargado y optimizado.', 'Custom seal loaded.'), 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Error cargando sello.', 'error');
    }
  }

  async function handlePrint(): Promise<void> {
    if (!printRef.current || !activeDoc) return;
    try {
      await printDiegeticElement({
        title: activeDoc.title || 'Escriba Real',
        sourceElement: printRef.current,
      });
      eventBus.emit('handout.published', {
        campaignId: campaign.id,
        sourceModule: 'documents',
        title: activeDoc.title || 'Documento oficial',
        summary: `Documento (${activeDoc.type}) preparado para impresión.`,
      });
    } catch {
      notify(pickLocale(locale, 'Error preparando la impresión.', 'Print failed.'), 'error');
    }
  }

  function handleProject(): void {
    if (!activeDoc) return;
    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'document',
      title: activeDoc.title || 'Documento',
      subtitle: activeDoc.signature ? `Fdo: ${activeDoc.signature}` : undefined,
      rawBody: activeDoc.body,
      themeClass: `${activeDoc.texture} ${activeDoc.font}`,
    });
    notify(
      pickLocale(locale, 'Documento proyectado en Segunda Pantalla.', 'Document projected to players.'),
      'success',
    );
  }

  const SealIcon = activeDoc ? SEAL_ICONS[activeDoc.sealEmblem] : Crown;
  const textScale = activeDoc && activeDoc.body.length > 900 ? 0.82 : 1;

  return (
    <div className="grid h-full grid-cols-1 overflow-hidden lg:grid-cols-[360px_1fr]">
      <aside className="flex flex-col border-b border-[var(--ui-border)] bg-[var(--ui-surface)] lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between border-b border-[var(--ui-border)] px-5 py-4">
          <div>
            <span className="font-mono-tech text-xs tracking-wider text-[var(--ui-accent)] uppercase">
              {pickLocale(locale, 'Imprenta y Entregables', 'Press & Handouts')}
            </span>
            <h1 className="font-display mt-0.5 text-xl font-bold text-[var(--ui-text)]">
              {pickLocale(locale, 'Escriba Real', 'Royal Scribe')}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void handleCreateDocument()}
            className="inline-flex items-center gap-1 rounded border border-[var(--ui-border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--ui-text)] hover:border-[var(--ui-accent)]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Nuevo', 'New')}
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Document Selector */}
          <div className="flex items-center gap-2">
            <select
              aria-label={pickLocale(locale, 'Documento activo', 'Active document')}
              value={activeDoc?.id ?? ''}
              onChange={(e) => void persistDocuments(items, e.target.value)}
              className="flex-1 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            >
              {items.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title || (pickLocale(locale, 'Sin título', 'Untitled'))} ({doc.type})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleDeleteDocument()}
              className="rounded border border-[var(--ui-border)] p-1.5 text-[var(--ui-text-muted)] hover:border-[var(--ui-danger)] hover:text-[var(--ui-danger)]"
              aria-label={pickLocale(locale, 'Eliminar documento', 'Delete document')}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {activeDoc && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="doc-type" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                    {pickLocale(locale, 'Formato', 'Format')}
                  </label>
                  <select
                    id="doc-type"
                    value={activeDoc.type}
                    onChange={(e) =>
                      void updateActiveDocument({
                        type: e.target.value as DocumentItem['type'],
                      })
                    }
                    className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2.5 py-2 text-sm text-[var(--ui-text)]"
                  >
                    <option value="decree">{pickLocale(locale, 'Decreto Real', 'Royal Decree')}</option>
                    <option value="letter">{pickLocale(locale, 'Carta Manuscrita', 'Letter')}</option>
                    <option value="contract">{pickLocale(locale, 'Contrato / Edicto', 'Contract')}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="doc-texture" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                    {pickLocale(locale, 'Papel', 'Paper')}
                  </label>
                  <select
                    id="doc-texture"
                    value={activeDoc.texture}
                    onChange={(e) =>
                      void updateActiveDocument({ texture: e.target.value as PaperTexture })
                    }
                    className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2.5 py-2 text-sm text-[var(--ui-text)]"
                  >
                    <option value="texture-clean">{pickLocale(locale, 'Pergamino Real', 'Royal Parchment')}</option>
                    <option value="texture-gritty">{pickLocale(locale, 'Panfleto Sucio', 'Gritty Paper')}</option>
                    <option value="texture-magic">{pickLocale(locale, 'Hoja Arcana', 'Arcane Sheet')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="doc-font" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                  {pickLocale(locale, 'Tipografía editorial', 'Typography')}
                </label>
                <select
                  id="doc-font"
                  value={activeDoc.font}
                  onChange={(e) =>
                    void updateActiveDocument({ font: e.target.value as DocumentItem['font'] })
                  }
                  className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2.5 py-2 text-sm text-[var(--ui-text)]"
                >
                  <option value="font-royal">{pickLocale(locale, 'Corte Real (Cinzel)', 'Royal Court (Cinzel)')}</option>
                  <option value="font-script">{pickLocale(locale, 'Manuscrito (Special Elite)', 'Script (Special Elite)')}</option>
                </select>
              </div>

              <div>
                <label htmlFor="doc-title" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                  {pickLocale(locale, 'Título / Encabezado', 'Title / Header')}
                </label>
                <input
                  id="doc-title"
                  type="text"
                  value={activeDoc.title}
                  onChange={(e) => void updateActiveDocument({ title: e.target.value })}
                  className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-sm text-[var(--ui-text)]"
                />
              </div>

              <div>
                <label htmlFor="doc-body" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                  {pickLocale(locale, 'Cuerpo del documento', 'Body text')}
                </label>
                <textarea
                  id="doc-body"
                  rows={6}
                  value={activeDoc.body}
                  onChange={(e) => void updateActiveDocument({ body: e.target.value })}
                  className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-sm leading-relaxed text-[var(--ui-text)]"
                />
              </div>

              <div>
                <label htmlFor="doc-sig" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                  {pickLocale(locale, 'Firma / Autoridad', 'Signature')}
                </label>
                <input
                  id="doc-sig"
                  type="text"
                  value={activeDoc.signature}
                  onChange={(e) => void updateActiveDocument({ signature: e.target.value })}
                  className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-sm text-[var(--ui-text)]"
                />
              </div>

              {activeDoc.type === 'decree' && (
                <div className="space-y-2 rounded border border-[var(--ui-border)] bg-[var(--ui-input)] p-3">
                  <span className="block text-xs font-semibold text-[var(--ui-text-secondary)]">
                    {pickLocale(locale, 'Sello de lacre', 'Wax seal')}
                  </span>
                  <div className="grid grid-cols-6 gap-1.5">
                    {(Object.keys(SEAL_ICONS) as Array<keyof typeof SEAL_ICONS>).map((key) => {
                      const Icon = SEAL_ICONS[key];
                      const selected = activeDoc.sealEmblem === key && !activeDoc.customSealImage;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            void updateActiveDocument({ sealEmblem: key, customSealImage: '' })
                          }
                          className={`flex items-center justify-center rounded border p-2 ${
                            selected
                              ? 'border-[var(--ui-accent)] bg-[var(--ui-surface-elevated)] text-[var(--ui-accent)]'
                              : 'border-[var(--ui-border)] text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
                          }`}
                          aria-label={`Sello ${key}`}
                        >
                          <Icon className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      );
                    })}
                  </div>
                  <label className="mt-2 flex cursor-pointer items-center justify-center gap-1.5 rounded border border-dashed border-[var(--ui-border-strong)] px-3 py-1.5 text-xs text-[var(--ui-text-secondary)] hover:border-[var(--ui-accent)] hover:text-[var(--ui-text)]">
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {pickLocale(locale, 'Subir emblema propio (PNG/JPG/WebP)', 'Upload custom seal')}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void handleSealUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              )}
            </>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-[var(--ui-border)] p-4">
          <button
            type="button"
            onClick={handleProject}
            className="inline-flex items-center justify-center gap-1.5 rounded border border-[var(--ui-border-strong)] px-3 py-2 text-xs font-medium text-[var(--ui-text)] hover:border-[var(--ui-accent)]"
          >
            <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Proyectar', 'Project')}
          </button>
          <button
            type="button"
            onClick={() => void handlePrint()}
            className="inline-flex items-center justify-center gap-1.5 rounded bg-[var(--ui-accent)] px-3 py-2 text-xs font-semibold text-[var(--ui-accent-ink)] hover:bg-[var(--ui-accent-hover)]"
          >
            <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Imprimir / PDF', 'Print / PDF')}
          </button>
        </div>
      </aside>

      {/* Diegetic A4 Preview Stage */}
      <section className="diegetic-stage flex flex-col overflow-hidden">
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-4">
          <span className="font-mono-tech text-xs text-[var(--ui-text-muted)] uppercase">
            A4 · 210 × 297 mm
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
              className="rounded border border-[var(--ui-border)] px-2 py-0.5 text-xs text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]"
            >
              -
            </button>
            <span className="font-mono-tech w-11 text-center text-xs text-[var(--ui-text)]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(2))))}
              className="rounded border border-[var(--ui-border)] px-2 py-0.5 text-xs text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]"
            >
              +
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-8">
          {activeDoc && (
            <div className="flex justify-center">
              <div ref={printRef} style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}>
                <article className={`paper-page ${activeDoc.texture} ${activeDoc.font}`}>
                  <div
                    className={
                      activeDoc.type === 'decree'
                        ? 'doc-decree-inner'
                        : activeDoc.type === 'contract'
                          ? 'doc-contract-inner'
                          : 'doc-letter-inner'
                    }
                    style={{ fontSize: `${textScale}rem` }}
                  >
                    {activeDoc.type === 'decree' && (
                      <div className="wax-seal mb-6">
                        {activeDoc.customSealImage ? (
                          <img src={activeDoc.customSealImage} alt="Sello oficial" />
                        ) : (
                          <SealIcon className="h-10 w-10" strokeWidth={1.5} />
                        )}
                      </div>
                    )}
                    {activeDoc.title && (
                      <h1 className="doc-title mb-6 border-b-2 border-[#b68c2e] pb-3 text-3xl font-bold tracking-wide uppercase">
                        {activeDoc.title}
                      </h1>
                    )}
                    <SafeHtml
                      text={activeDoc.body}
                      className="doc-body flex-1 text-lg leading-relaxed"
                    />
                    {activeDoc.signature && (
                      <div className="doc-signature mt-8 w-full text-right text-xl font-semibold">
                        {activeDoc.type === 'decree' ? `Fdo: ${activeDoc.signature}` : activeDoc.signature}
                      </div>
                    )}
                  </div>
                </article>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
