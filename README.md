# The Realm's Herald — Mancos&Dragons

> *"Donde la pluma es tan poderosa como la espada."*

**The Realm's Herald** es una suite modular **Local-First (PWA)** para Dungeon Masters, diseñada para crear documentos diegéticos imprimibles y orquestar campañas vivas 100% offline.

## Arquitectura (v1.0.0-alpha.1)

- **Stack:** TypeScript estricto (`strict: true`), Vite, React 19, Tailwind CSS v4 compilado, Zod, Dexie.js (IndexedDB), DOMPurify, Lucide Icons y fuentes locales WOFF2 (`@fontsource/*`).
- **Aislamiento modular:** `src/core/` es 100% agnóstico de UI; `eslint-plugin-boundaries` prohíbe importaciones cruzadas entre módulos (`src/modules/A` nunca importa `src/modules/B`).
- **Seguridad ISO/IEC 27001:** cero CDNs externos, CSP estricta en `public/_headers`, sanitización con DOMPurify, importación JSON con defensa contra *Prototype Pollution*, claves BYOK restringidas a sesión (nunca `localStorage`) y Segunda Pantalla pública aislada vía `BroadcastChannel`.
- **Decisiones documentadas:** ver [`docs/adr/`](./docs/adr/).

## Módulos Activos (Oleada 1)

1. **La Voz del Conejo** (`src/modules/newspaper/`): editor de gacetas 12 columnas, portadas especiales (Se Busca, Decreto, Obituario), Buzón de Redacción inter-módulos, importación JSON compatible v0/v1, impresión vectorial y proyección a Segunda Pantalla.
2. **Susurros de Taberna** (`src/modules/rumors/`): rumores procedurales ES/EN offline con veracidad/temática, historial persistente en IndexedDB, notas privadas aisladas del DM y envío directo a Prensa.
3. **Escriba Real** (`src/modules/documents/`): archivo multi-documento de decretos, cartas y contratos con sellos vectoriales o emblemas locales comprimidos.
4. **Pregonero Visual** (`src/modules/flyers/`): lienzo táctil (`PointerEvents`) con persistencia en IndexedDB, texto, imágenes y sellos callejeros (*clutter*).

## Desarrollo y Verificación

```bash
npm install
npm run dev        # Servidor local Vite
npm run gate       # Typecheck + ESLint Boundaries + Vitest + Build PWA
npm run test:e2e   # Pruebas Playwright E2E
```

## Licencia

Licencia MIT — Fernando Machado / Mancos&Dragons.
