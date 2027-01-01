import { useRef, useState } from 'react';
import { MonitorPlay, Plus, Printer, Trash2 } from 'lucide-react';
import {
  createDefaultDocument,
  type Campaign,
  type DocumentItem,
} from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { readAndCompressImageFile } from '@core/storage/ImageAssetService';
import { printDiegeticElement } from '@shared/print/PrintService';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { SegmentedTabs } from '@shared/ui/SegmentedTabs';
import { useToast } from '@shared/ui/ToastProvider';
import { ToolWorkspaceLayout } from '@shared/ui/ToolWorkspaceLayout';
import { DocumentPreviewCanvas } from './DocumentPreviewCanvas';
import { DocumentContentPanel, DocumentStylePanel } from './DocumentSidebarPanels';

export interface DocumentsModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
}

function resolveActiveDocument(
  items: readonly DocumentItem[],
  activeDocumentId: string | null,
): DocumentItem | null {
  return items.find((doc) => doc.id === activeDocumentId) ?? items[0] ?? null;
}

export default function DocumentsModule({
  campaign,
  locale,
  onSaveCampaign,
}: DocumentsModuleProps) {
  const { notify } = useToast();
  const printRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(0.75);
  const [sidebarTab, setSidebarTab] = useState<'content' | 'style'>('content');

  const items = campaign.documents.items;
  const activeDoc = resolveActiveDocument(items, campaign.documents.activeDocumentId);

  async function persistDocuments(
    nextItems: DocumentItem[],
    nextActiveId: string | null,
  ): Promise<void> {
    await onSaveCampaign(
      { ...campaign, documents: { activeDocumentId: nextActiveId, items: nextItems } },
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
    await persistDocuments(
      items.map((doc) => (doc.id === updatedDoc.id ? updatedDoc : doc)),
      updatedDoc.id,
    );
  }

  async function handleCreateDocument(): Promise<void> {
    const fresh = createDefaultDocument();
    await persistDocuments([fresh, ...items], fresh.id);
    notify(pickLocale(locale, 'Nuevo documento creado.', 'New document created.'), 'success');
  }

  async function handleDeleteDocument(): Promise<void> {
    if (!activeDoc || items.length <= 1) {
      notify(
        pickLocale(
          locale,
          'Debe quedar al menos un documento en el archivo.',
          'At least one document must remain.',
        ),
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
      notify(pickLocale(locale, 'Sello personalizado optimizado.', 'Custom seal loaded.'), 'success');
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
    notify(pickLocale(locale, 'Documento proyectado en Segunda Pantalla.', 'Document projected.'), 'success');
  }

  return (
    <ToolWorkspaceLayout
      sidebarHeader={
        <div className="space-y-3 px-5 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-mono-tech text-[11px] tracking-wider text-[var(--ui-accent)] uppercase">
                {pickLocale(locale, 'Imprenta y Entregables', 'Press & Handouts')}
              </span>
              <h1 className="font-display text-lg font-bold text-[var(--ui-text)]">
                {pickLocale(locale, 'Escriba Real', 'Royal Scribe')}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => void handleCreateDocument()}
              className="btn-slate inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Nuevo', 'New')}
            </button>
          </div>

          <SegmentedTabs
            ariaLabel={pickLocale(locale, 'Pestañas de Escriba Real', 'Royal Scribe tabs')}
            value={sidebarTab}
            onChange={setSidebarTab}
            options={[
              { value: 'content', label: pickLocale(locale, 'Contenido', 'Content') },
              { value: 'style', label: pickLocale(locale, 'Papel y Sello', 'Paper & Seal') },
            ]}
          />
        </div>
      }
      sidebarBody={
        <div key={sidebarTab} className="animate-panel-reveal space-y-4">
          <div className="flex items-center gap-2">
            <select
              aria-label={pickLocale(locale, 'Documento activo', 'Active document')}
              value={activeDoc?.id ?? ''}
              onChange={(e) => void persistDocuments(items, e.target.value)}
              className="surface-recessed flex-1 rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            >
              {items.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title || pickLocale(locale, 'Sin título', 'Untitled')} ({doc.type})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleDeleteDocument()}
              className="btn-slate rounded p-1.5 text-[var(--ui-text-muted)] hover:border-[var(--ui-danger)] hover:text-[var(--ui-danger)]"
              aria-label={pickLocale(locale, 'Eliminar documento', 'Delete document')}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {activeDoc && sidebarTab === 'content' && (
            <DocumentContentPanel
              doc={activeDoc}
              locale={locale}
              onUpdate={(patch) => void updateActiveDocument(patch)}
            />
          )}

          {activeDoc && sidebarTab === 'style' && (
            <DocumentStylePanel
              doc={activeDoc}
              locale={locale}
              onUpdate={(patch) => void updateActiveDocument(patch)}
              onSealUpload={(file) => void handleSealUpload(file)}
            />
          )}
        </div>
      }
      sidebarFooter={
        <div className="grid grid-cols-2 gap-2 p-3.5">
          <button
            type="button"
            onClick={handleProject}
            className="btn-slate inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-medium"
          >
            <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Proyectar', 'Project')}
          </button>
          <button
            type="button"
            onClick={() => void handlePrint()}
            className="btn-brass inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-semibold"
          >
            <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Imprimir / PDF', 'Print / PDF')}
          </button>
        </div>
      }
      stageToolbar={
        <>
          <span className="font-mono-tech text-xs text-[var(--ui-text-muted)] uppercase">
            A4 · 210 × 297 mm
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
              onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(2))))}
              className="btn-slate rounded px-2 py-0.5 text-xs"
            >
              +
            </button>
          </div>
        </>
      }
      stageContent={
        <div className="p-8">
          {activeDoc && (
            <DocumentPreviewCanvas doc={activeDoc} zoom={zoom} printRef={printRef} />
          )}
        </div>
      }
    />
  );
}
