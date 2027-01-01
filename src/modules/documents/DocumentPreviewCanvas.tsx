import type { RefObject } from 'react';
import type { DocumentItem } from '@core/campaign/schemas';
import { SafeHtml } from '@shared/ui/SafeHtml';
import { SEAL_ICONS } from './DocumentSidebarPanels';

const DOCUMENT_INNER_CLASS: Record<DocumentItem['type'], string> = {
  decree: 'doc-decree-inner',
  contract: 'doc-contract-inner',
  letter: 'doc-letter-inner',
};

interface DocumentPreviewCanvasProps {
  readonly doc: DocumentItem;
  readonly zoom: number;
  readonly printRef: RefObject<HTMLDivElement | null>;
}

export function DocumentPreviewCanvas({ doc, zoom, printRef }: DocumentPreviewCanvasProps) {
  const SealIcon = SEAL_ICONS[doc.sealEmblem];
  const textScale = doc.body.length > 900 ? 0.82 : 1;
  const signatureLabel = doc.type === 'decree' ? `Fdo: ${doc.signature}` : doc.signature;

  return (
    <div className="flex justify-center">
      <div ref={printRef} style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}>
        <article className={`paper-page ${doc.texture} ${doc.font}`}>
          <div className={DOCUMENT_INNER_CLASS[doc.type]} style={{ fontSize: `${textScale}rem` }}>
            {doc.type === 'decree' && (
              <div className="wax-seal mb-6">
                {doc.customSealImage ? (
                  <img src={doc.customSealImage} alt="Sello oficial" />
                ) : (
                  <SealIcon className="h-10 w-10" strokeWidth={1.5} />
                )}
              </div>
            )}
            {doc.title && (
              <h1 className="doc-title mb-6 border-b-2 border-[#b68c2e] pb-3 text-3xl font-bold tracking-wide uppercase">
                {doc.title}
              </h1>
            )}
            <SafeHtml text={doc.body} className="doc-body flex-1 text-lg leading-relaxed" />
            {doc.signature && (
              <div className="doc-signature mt-8 w-full text-right text-xl font-semibold">
                {signatureLabel}
              </div>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
