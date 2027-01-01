import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ImagePlus,
  Minus,
  MonitorPlay,
  Plus,
  Printer,
  RotateCcw,
  RotateCw,
  Stamp,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  createDefaultFlyer,
  type Campaign,
  type FlyerElement,
  type FlyerFilter,
  type FlyerItem,
  type PaperTexture,
} from '@core/campaign/schemas';
import { eventBus } from '@core/events/EventBus';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { validateSafeImageUrl } from '@core/security/securityGuards';
import { readAndCompressImageFile } from '@core/storage/ImageAssetService';
import { printDiegeticElement } from '@shared/print/PrintService';
import { broadcastPlayerProjection } from '@shared/screen/PlayerProjectionBridge';
import { useToast } from '@shared/ui/ToastProvider';

export interface FlyersModuleProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
}

const FILTER_STYLES: Record<FlyerFilter, string> = {
  none: '',
  sepia: 'sepia(0.75) contrast(1.15)',
  grayscale: 'grayscale(1) contrast(1.25)',
  blood: 'brightness(0.92) sepia(0.35) hue-rotate(320deg) saturate(2.5)',
};

function renderStampGraphic(kind: FlyerElement['stampKind'], scale: number) {
  const size = Math.round(96 * scale);
  if (kind === 'mug-ring') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(96,55,22,0.45)" strokeWidth="7" />
        <circle cx="52" cy="49" r="35" fill="none" stroke="rgba(72,38,14,0.28)" strokeWidth="3" />
      </svg>
    );
  }
  if (kind === 'blood-splatter') {
    return (
      <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
        <path
          d="M48 22 C64 20 74 36 69 52 C78 60 66 78 52 72 C36 80 24 64 31 48 C22 36 34 22 48 22 Z"
          fill="rgba(128,18,18,0.68)"
        />
        <circle cx="80" cy="30" r="5" fill="rgba(128,18,18,0.55)" />
        <circle cx="22" cy="75" r="4" fill="rgba(128,18,18,0.55)" />
      </svg>
    );
  }
  if (kind === 'wanted-tag') {
    return (
      <div
        className="border-4 border-double border-[#7f1d1d] px-4 py-1 text-center font-bold tracking-widest text-[#7f1d1d] uppercase"
        style={{ fontFamily: 'var(--font-poster)', fontSize: `${Math.round(22 * scale)}px` }}
      >
        SE BUSCA
      </div>
    );
  }
  return (
    <div
      className="flex items-center justify-center rounded-full border-2 border-dashed border-white/30 bg-[#8c1d18] text-[#f6ead0] shadow-md"
      style={{ width: size, height: size, fontFamily: 'var(--font-display)', fontSize: `${Math.round(14 * scale)}px` }}
    >
      SELLO
    </div>
  );
}

export default function FlyersModule({ campaign, locale, onSaveCampaign }: FlyersModuleProps) {
  const { notify } = useToast();
  const printRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const [newText, setNewText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [zoom, setZoom] = useState(0.75);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const dragStateRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);

  const flyers = campaign.flyers.items;
  const activeFlyer =
    flyers.find((item) => item.id === campaign.flyers.activeFlyerId) ?? flyers[0] ?? null;

  async function persistFlyers(nextItems: FlyerItem[], nextActiveId: string | null): Promise<void> {
    await onSaveCampaign(
      {
        ...campaign,
        flyers: {
          activeFlyerId: nextActiveId,
          items: nextItems,
        },
      },
      'flyers',
    );
  }

  async function updateActiveFlyer(patch: Partial<FlyerItem>): Promise<void> {
    if (!activeFlyer) return;
    const updated: FlyerItem = {
      ...activeFlyer,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await persistFlyers(
      flyers.map((item) => (item.id === updated.id ? updated : item)),
      updated.id,
    );
  }

  async function handleAddElement(element: FlyerElement): Promise<void> {
    if (!activeFlyer) return;
    await updateActiveFlyer({ elements: [...activeFlyer.elements, element] });
    setSelectedElId(element.id);
  }

  async function handleUpdateElement(id: string, patch: Partial<FlyerElement>): Promise<void> {
    if (!activeFlyer) return;
    const nextElements = activeFlyer.elements.map((el) => (el.id === id ? { ...el, ...patch } : el));
    await updateActiveFlyer({ elements: nextElements });
  }

  async function handleRemoveElement(id: string): Promise<void> {
    if (!activeFlyer) return;
    await updateActiveFlyer({ elements: activeFlyer.elements.filter((el) => el.id !== id) });
    if (selectedElId === id) setSelectedElId(null);
  }

  async function handleAddText(): Promise<void> {
    const trimmed = newText.trim();
    if (!trimmed) return;
    await handleAddElement({
      id: `flyer-el-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'text',
      x: 90,
      y: 120,
      scale: 1,
      rotation: 0,
      content: trimmed,
    });
    setNewText('');
  }

  async function handleAddImageUrl(): Promise<void> {
    const safe = validateSafeImageUrl(imageUrl);
    if (!safe) {
      notify(pickLocale(locale, 'URL de imagen inválida o no segura.', 'Invalid image URL.'), 'error');
      return;
    }
    await handleAddElement({
      id: `flyer-el-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'image',
      x: 110,
      y: 150,
      scale: 1,
      rotation: 0,
      src: safe,
    });
    setImageUrl('');
  }

  async function handleUploadImage(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      const compressed = await readAndCompressImageFile(file);
      await handleAddElement({
        id: `flyer-el-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'image',
        x: 110,
        y: 150,
        scale: 1,
        rotation: 0,
        src: compressed,
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Error cargando imagen.', 'error');
    }
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>, element: FlyerElement): void {
    if ((event.target as HTMLElement).closest('button')) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const canvasRect = canvas.getBoundingClientRect();
    const elX = (event.clientX - canvasRect.left) / zoom;
    const elY = (event.clientY - canvasRect.top) / zoom;
    dragStateRef.current = {
      id: element.id,
      offsetX: elX - element.x,
      offsetY: elY - element.y,
    };
    setSelectedElId(element.id);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragStateRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas || !activeFlyer) return;

    const canvasRect = canvas.getBoundingClientRect();
    const nextX = Math.round((event.clientX - canvasRect.left) / zoom - drag.offsetX);
    const nextY = Math.round((event.clientY - canvasRect.top) / zoom - drag.offsetY);
    const boundedX = Math.max(-100, Math.min(900, nextX));
    const boundedY = Math.max(-100, Math.min(1300, nextY));

    const elNode = event.currentTarget;
    elNode.style.left = `${boundedX}px`;
    elNode.style.top = `${boundedY}px`;
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
    const drag = dragStateRef.current;
    if (!drag) return;
    const left = Number.parseFloat(event.currentTarget.style.left) || 0;
    const top = Number.parseFloat(event.currentTarget.style.top) || 0;
    dragStateRef.current = null;
    void handleUpdateElement(drag.id, { x: left, y: top });
  }

  async function handlePrint(): Promise<void> {
    if (!printRef.current || !activeFlyer) return;
    await printDiegeticElement({
      title: activeFlyer.name,
      sourceElement: printRef.current,
    });
    eventBus.emit('handout.published', {
      campaignId: campaign.id,
      sourceModule: 'flyers',
      title: activeFlyer.name,
      summary: `Panfleto "${activeFlyer.name}" enviado a impresión.`,
    });
  }

  function handleProject(): void {
    if (!activeFlyer) return;
    const textLines = activeFlyer.elements
      .filter((el) => el.type === 'text' && el.content)
      .map((el) => el.content)
      .join('\n\n');
    const firstImage = activeFlyer.elements.find((el) => el.type === 'image' && el.src)?.src;

    broadcastPlayerProjection({
      campaignId: campaign.id,
      kind: 'flyer',
      title: activeFlyer.name,
      rawBody: textLines,
      imageUrl: firstImage,
      themeClass: activeFlyer.texture,
    });
    notify(
      pickLocale(locale, 'Panfleto proyectado en Segunda Pantalla.', 'Flyer projected to players.'),
      'success',
    );
  }

  return (
    <div className="grid h-full grid-cols-1 overflow-hidden lg:grid-cols-[360px_1fr]">
      <aside className="flex flex-col border-b border-[var(--ui-border)] bg-[var(--ui-surface)] lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between border-b border-[var(--ui-border)] px-5 py-4">
          <div>
            <span className="font-mono-tech text-xs tracking-wider text-[var(--ui-accent)] uppercase">
              {pickLocale(locale, 'Canvas Táctil · Persistente', 'Touch Canvas · Saved')}
            </span>
            <h1 className="font-display mt-0.5 text-xl font-bold text-[var(--ui-text)]">
              {pickLocale(locale, 'Pregonero Visual', 'Visual Town Crier')}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              const created = createDefaultFlyer();
              void persistFlyers([created, ...flyers], created.id);
            }}
            className="inline-flex items-center gap-1 rounded border border-[var(--ui-border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--ui-text)] hover:border-[var(--ui-accent)]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Nuevo', 'New')}
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {activeFlyer && (
            <>
              <div className="flex items-center gap-2">
                <select
                  aria-label={pickLocale(locale, 'Panfleto activo', 'Active flyer')}
                  value={activeFlyer.id}
                  onChange={(e) => void persistFlyers(flyers, e.target.value)}
                  className="flex-1 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                >
                  {flyers.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  aria-label={pickLocale(locale, 'Nombre del panfleto', 'Flyer name')}
                  value={activeFlyer.name}
                  onChange={(e) => void updateActiveFlyer({ name: e.target.value })}
                  className="w-32 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2 py-1.5 text-xs text-[var(--ui-text)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="flyer-texture" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                    {pickLocale(locale, 'Textura', 'Texture')}
                  </label>
                  <select
                    id="flyer-texture"
                    value={activeFlyer.texture}
                    onChange={(e) =>
                      void updateActiveFlyer({ texture: e.target.value as PaperTexture })
                    }
                    className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2 py-1.5 text-xs text-[var(--ui-text)]"
                  >
                    <option value="texture-clean">{pickLocale(locale, 'Pergamino Limpio', 'Clean Parchment')}</option>
                    <option value="texture-gritty">{pickLocale(locale, 'Panfleto Sucio', 'Gritty Paper')}</option>
                    <option value="texture-magic">{pickLocale(locale, 'Papel Arcano', 'Arcane Paper')}</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="flyer-filter" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
                    {pickLocale(locale, 'Desgaste', 'Wear Filter')}
                  </label>
                  <select
                    id="flyer-filter"
                    value={activeFlyer.filter}
                    onChange={(e) =>
                      void updateActiveFlyer({ filter: e.target.value as FlyerFilter })
                    }
                    className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2 py-1.5 text-xs text-[var(--ui-text)]"
                  >
                    <option value="none">{pickLocale(locale, 'Ninguno', 'None')}</option>
                    <option value="sepia">Sepia</option>
                    <option value="grayscale">{pickLocale(locale, 'Blanco y Negro', 'Grayscale')}</option>
                    <option value="blood">{pickLocale(locale, 'Tinte Carmesí', 'Crimson Stain')}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--ui-border)] pt-3">
                <label htmlFor="flyer-text-input" className="block text-xs font-medium text-[var(--ui-text-secondary)]">
                  {pickLocale(locale, 'Añadir bloque de texto', 'Add text block')}
                </label>
                <textarea
                  id="flyer-text-input"
                  rows={2}
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder={pickLocale(locale, 'Ej: TORNEO DE TABERNA · 100 PO', 'e.g. TAVERN BRAWL · 100 GP')}
                  className="w-full rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-3 py-2 text-xs text-[var(--ui-text)]"
                />
                <button
                  type="button"
                  onClick={() => void handleAddText()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--ui-text)] hover:border-[var(--ui-accent)]"
                >
                  <Type className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {pickLocale(locale, 'Insertar texto', 'Insert text')}
                </button>
              </div>

              <div className="space-y-2 border-t border-[var(--ui-border)] pt-3">
                <label htmlFor="flyer-img-url" className="block text-xs font-medium text-[var(--ui-text-secondary)]">
                  {pickLocale(locale, 'Añadir ilustración', 'Add illustration')}
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="flyer-img-url"
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-input)] px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAddImageUrl()}
                    className="rounded border border-[var(--ui-border-strong)] px-2.5 text-xs text-[var(--ui-text)] hover:border-[var(--ui-accent)]"
                    aria-label="Insertar URL"
                  >
                    <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
                <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded border border-dashed border-[var(--ui-border-strong)] px-3 py-1.5 text-xs text-[var(--ui-text-secondary)] hover:border-[var(--ui-accent)] hover:text-[var(--ui-text)]">
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {pickLocale(locale, 'Subir imagen local (WebP auto)', 'Upload local image')}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => void handleUploadImage(e.target.files?.[0])}
                  />
                </label>
              </div>

              <div className="space-y-2 border-t border-[var(--ui-border)] pt-3">
                <span className="flex items-center gap-1.5 text-xs font-medium text-[var(--ui-text-secondary)]">
                  <Stamp className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {pickLocale(locale, 'Sellos y marcas callejeras (Clutter)', 'Street clutter & stamps')}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['wanted-tag', 'Sello Se Busca'],
                      ['wax-seal', 'Lacre Rojo'],
                      ['mug-ring', 'Marca de Jarra'],
                      ['blood-splatter', 'Mancha Carmesí'],
                    ] as const
                  ).map(([kind, label]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() =>
                        void handleAddElement({
                          id: `flyer-stamp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                          type: 'stamp',
                          stampKind: kind,
                          x: 160,
                          y: 180,
                          scale: 1,
                          rotation: -4,
                        })
                      }
                      className="rounded border border-[var(--ui-border)] bg-[var(--ui-input)] px-2 py-1.5 text-xs text-[var(--ui-text-secondary)] hover:border-[var(--ui-accent)] hover:text-[var(--ui-text)]"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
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

      {/* Touch-ready Diegetic Flyer Stage */}
      <section className="diegetic-stage flex flex-col overflow-hidden">
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-4">
          <span className="font-mono-tech text-xs text-[var(--ui-text-muted)] uppercase">
            {pickLocale(locale, 'Arrastra con ratón o táctil', 'Drag with mouse or touch')}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
              className="rounded border border-[var(--ui-border)] px-2 py-0.5 text-xs text-[var(--ui-text-secondary)]"
            >
              -
            </button>
            <span className="font-mono-tech w-11 text-center text-xs text-[var(--ui-text)]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(2))))}
              className="rounded border border-[var(--ui-border)] px-2 py-0.5 text-xs text-[var(--ui-text-secondary)]"
            >
              +
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-8">
          {activeFlyer && (
            <div className="flex justify-center">
              <div ref={printRef} style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}>
                <div
                  ref={canvasRef}
                  className={`paper-page ${activeFlyer.texture} select-none`}
                  style={{ padding: 0, filter: FILTER_STYLES[activeFlyer.filter] || undefined }}
                >
                  {activeFlyer.elements.map((el) => {
                    const isSelected = selectedElId === el.id;
                    return (
                      <div
                        key={el.id}
                        onPointerDown={(e) => handlePointerDown(e, el)}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        style={{
                          left: `${el.x}px`,
                          top: `${el.y}px`,
                          transform: `rotate(${el.rotation}deg)`,
                          touchAction: 'none',
                        }}
                        className={`group absolute cursor-grab p-1 active:cursor-grabbing ${
                          isSelected ? 'outline-2 outline-[#b4651a]' : 'hover:outline hover:outline-dashed hover:outline-[#b4651a]'
                        }`}
                      >
                        {/* Floating scale/rotate/delete toolbar hidden during print */}
                        <div className="print-hidden absolute -top-9 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded border border-[var(--ui-border-strong)] bg-[#1a1d22] px-2 py-1 text-xs whitespace-nowrap text-[var(--ui-text)] opacity-0 shadow-lg transition group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateElement(el.id, {
                                scale: Math.max(0.2, Number((el.scale - 0.1).toFixed(1))),
                              })
                            }
                            className="p-0.5 hover:text-[var(--ui-accent)]"
                            aria-label="Reducir escala"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="font-mono-tech text-[11px]">{el.scale.toFixed(1)}x</span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateElement(el.id, {
                                scale: Math.min(5, Number((el.scale + 0.1).toFixed(1))),
                              })
                            }
                            className="p-0.5 hover:text-[var(--ui-accent)]"
                            aria-label="Aumentar escala"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateElement(el.id, { rotation: el.rotation - 5 })
                            }
                            className="p-0.5 hover:text-[var(--ui-accent)]"
                            aria-label="Rotar izquierda"
                          >
                            <RotateCcw className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateElement(el.id, { rotation: el.rotation + 5 })
                            }
                            className="p-0.5 hover:text-[var(--ui-accent)]"
                            aria-label="Rotar derecha"
                          >
                            <RotateCw className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRemoveElement(el.id)}
                            className="p-0.5 text-[var(--ui-danger)] hover:opacity-80"
                            aria-label="Eliminar elemento"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>

                        {el.type === 'text' && (
                          <div
                            className="pointer-events-none leading-tight font-bold whitespace-pre-wrap text-[#1b1815]"
                            style={{
                              fontFamily: 'var(--font-display)',
                              fontSize: `${Math.round(el.scale * 24)}px`,
                            }}
                          >
                            {el.content}
                          </div>
                        )}
                        {el.type === 'image' && el.src && (
                          <img
                            src={el.src}
                            alt=""
                            className="pointer-events-none object-contain mix-blend-multiply"
                            style={{ width: `${Math.round(el.scale * 240)}px`, height: 'auto' }}
                          />
                        )}
                        {el.type === 'stamp' && (
                          <div className="pointer-events-none">
                            {renderStampGraphic(el.stampKind, el.scale)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
