import { escapePlainText } from '@core/security/securityGuards';

export interface PrintDocumentOptions {
  readonly title: string;
  readonly sourceElement: HTMLElement;
}

function collectActiveStyleNodes(): Node[] {
  const nodes: Node[] = [];
  document.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    nodes.push(node.cloneNode(true));
  });
  return nodes;
}

function cleanPrintableClone(source: HTMLElement): HTMLElement {
  const clone = source.cloneNode(true) as HTMLElement;
  clone.style.transform = 'none';
  clone.style.margin = '0';
  clone
    .querySelectorAll('.print-hidden, [data-print-hidden="true"], [data-empty-page="true"]')
    .forEach((el) => el.remove());
  clone.querySelectorAll('.is-selected').forEach((el) => el.classList.remove('is-selected'));
  return clone;
}

export async function printDiegeticElement(options: PrintDocumentOptions): Promise<void> {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const cleanup = (): void => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  try {
    const iframeDoc = iframe.contentDocument;
    const iframeWin = iframe.contentWindow;
    if (!iframeDoc || !iframeWin) {
      cleanup();
      return;
    }

    iframeDoc.open();
    iframeDoc.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${escapePlainText(options.title)}</title></head><body></body></html>`);
    iframeDoc.close();

    for (const styleNode of collectActiveStyleNodes()) {
      iframeDoc.head.appendChild(iframeDoc.importNode(styleNode, true));
    }

    const cloned = cleanPrintableClone(options.sourceElement);
    iframeDoc.body.appendChild(iframeDoc.importNode(cloned, true));

    if (iframeDoc.fonts && typeof iframeDoc.fonts.ready?.then === 'function') {
      await iframeDoc.fonts.ready;
    }

    iframeWin.addEventListener('afterprint', cleanup, { once: true });
    iframeWin.focus();
    iframeWin.print();
    setTimeout(cleanup, 4000);
  } catch (error) {
    cleanup();
    throw error;
  }
}
