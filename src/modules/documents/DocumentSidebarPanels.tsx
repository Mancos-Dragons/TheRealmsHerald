import { Crown, Feather, Flame, ScrollText, Shield, Skull, Upload } from 'lucide-react';
import type { DocumentItem, PaperTexture } from '@core/campaign/schemas';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';

export const SEAL_ICONS = {
  crown: Crown,
  scroll: ScrollText,
  shield: Shield,
  flame: Flame,
  skull: Skull,
  feather: Feather,
} as const;

interface DocumentContentPanelProps {
  readonly doc: DocumentItem;
  readonly locale: SupportedLocale;
  readonly onUpdate: (patch: Partial<DocumentItem>) => void;
}

export function DocumentContentPanel({ doc, locale, onUpdate }: DocumentContentPanelProps) {
  return (
    <>
      <div>
        <label htmlFor="doc-type" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
          {pickLocale(locale, 'Formato oficial', 'Document format')}
        </label>
        <select
          id="doc-type"
          value={doc.type}
          onChange={(e) => onUpdate({ type: e.target.value as DocumentItem['type'] })}
          className="surface-recessed w-full rounded px-2.5 py-2 text-sm text-[var(--ui-text)]"
        >
          <option value="decree">{pickLocale(locale, 'Decreto Real', 'Royal Decree')}</option>
          <option value="letter">{pickLocale(locale, 'Carta Manuscrita', 'Letter')}</option>
          <option value="contract">{pickLocale(locale, 'Contrato / Edicto', 'Contract')}</option>
        </select>
      </div>

      <div>
        <label htmlFor="doc-title" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
          {pickLocale(locale, 'Título / Encabezado', 'Title / Header')}
        </label>
        <input
          id="doc-title"
          type="text"
          value={doc.title}
          onChange={(e) => onUpdate({ title: e.target.value })}
          className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
        />
      </div>

      <div>
        <label htmlFor="doc-body" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
          {pickLocale(locale, 'Cuerpo del documento', 'Body text')}
        </label>
        <textarea
          id="doc-body"
          rows={7}
          value={doc.body}
          onChange={(e) => onUpdate({ body: e.target.value })}
          className="surface-recessed w-full rounded px-3 py-2 text-sm leading-relaxed text-[var(--ui-text)]"
        />
      </div>

      <div>
        <label htmlFor="doc-sig" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
          {pickLocale(locale, 'Firma / Autoridad', 'Signature')}
        </label>
        <input
          id="doc-sig"
          type="text"
          value={doc.signature}
          onChange={(e) => onUpdate({ signature: e.target.value })}
          className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
        />
      </div>
    </>
  );
}

interface DocumentStylePanelProps {
  readonly doc: DocumentItem;
  readonly locale: SupportedLocale;
  readonly onUpdate: (patch: Partial<DocumentItem>) => void;
  readonly onSealUpload: (file: File | undefined) => void;
}

export function DocumentStylePanel({
  doc,
  locale,
  onUpdate,
  onSealUpload,
}: DocumentStylePanelProps) {
  return (
    <>
      <div>
        <label htmlFor="doc-texture" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
          {pickLocale(locale, 'Textura del papel', 'Paper texture')}
        </label>
        <select
          id="doc-texture"
          value={doc.texture}
          onChange={(e) => onUpdate({ texture: e.target.value as PaperTexture })}
          className="surface-recessed w-full rounded px-2.5 py-2 text-sm text-[var(--ui-text)]"
        >
          <option value="texture-clean">{pickLocale(locale, 'Pergamino Real', 'Royal Parchment')}</option>
          <option value="texture-gritty">{pickLocale(locale, 'Panfleto Sucio', 'Gritty Paper')}</option>
          <option value="texture-magic">{pickLocale(locale, 'Hoja Arcana', 'Arcane Sheet')}</option>
        </select>
      </div>

      <div>
        <label htmlFor="doc-font" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
          {pickLocale(locale, 'Tipografía editorial', 'Typography')}
        </label>
        <select
          id="doc-font"
          value={doc.font}
          onChange={(e) => onUpdate({ font: e.target.value as DocumentItem['font'] })}
          className="surface-recessed w-full rounded px-2.5 py-2 text-sm text-[var(--ui-text)]"
        >
          <option value="font-royal">{pickLocale(locale, 'Corte Real (Cinzel)', 'Royal Court (Cinzel)')}</option>
          <option value="font-script">{pickLocale(locale, 'Manuscrito (Special Elite)', 'Script (Special Elite)')}</option>
        </select>
      </div>

      {doc.type === 'decree' && (
        <div className="surface-recessed space-y-2.5 rounded p-3.5">
          <span className="block text-xs font-semibold text-[var(--ui-text-secondary)]">
            {pickLocale(locale, 'Sello de lacre', 'Wax seal')}
          </span>
          <div className="grid grid-cols-6 gap-1.5">
            {(Object.keys(SEAL_ICONS) as Array<keyof typeof SEAL_ICONS>).map((key) => {
              const Icon = SEAL_ICONS[key];
              const selected = doc.sealEmblem === key && !doc.customSealImage;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onUpdate({ sealEmblem: key, customSealImage: '' })}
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
          <label className="btn-slate flex cursor-pointer items-center justify-center gap-1.5 rounded px-3 py-2 text-xs">
            <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Subir emblema propio', 'Upload custom seal')}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => onSealUpload(e.target.files?.[0])}
            />
          </label>
        </div>
      )}
    </>
  );
}
