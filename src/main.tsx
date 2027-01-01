import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Offline bundled fonts (zero external Google Fonts CDN dependency)
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/old-standard-tt/400.css';
import '@fontsource/old-standard-tt/400-italic.css';
import '@fontsource/old-standard-tt/700.css';
import '@fontsource/special-elite/400.css';
import '@fontsource/rye/400.css';

import '@shared/ui/ui-tokens.css';
import '@shared/print/print-themes.css';
import { App } from '@app/App';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('No se encontró el contenedor #root en index.html.');
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
