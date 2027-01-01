# ADR-0001: Decisión de Stack Tecnológico y Estrategia de Migración

- **Estado:** Aceptado
- **Fecha:** 2027-01-01
- **Autores:** Arquitectura de Software / Mancos&Dragons

## Contexto

La versión inicial de *The Realm's Herald* (`v0.4.1`, 4.616 LOC en Vanilla ES6 sin paso de compilación) permitió validar cuatro módulos iniciales (*La Voz del Conejo*, *Susurros de Taberna*, *Escriba Real* y *Pregonero Visual*), pero acumuló riesgos estructurales (ISO/IEC 5055) y de seguridad (ISO/IEC 27001) críticos al planificar su crecimiento a 14 módulos conectados:

1. **Dependencia total de 7 CDNs externos sin SRI ni CSP**, incluyendo Bootstrap 5 y Tailwind Play CDN en tiempo de ejecución, lo que impide el uso offline en mesa real.
2. **Vulnerabilidades de XSS almacenado/reflejado (`CWE-79`) e inyección CSS** por renderizado imperativo basado en `innerHTML` y `<style>.innerHTML`.
3. **Duplicación severa** (`exportPDF()` triplicado, `escapeHTML()` cuadruplicado, estilos `.paper-page` y texturas replicados en 3 hojas CSS) y controladores monolíticos (> 640 LOC, complejidad ciclomática > 15).
4. **Ausencia de tipado estático, linters arquitectónicos y pruebas** sobre la mayoría de los modelos.

## Decisión

Adoptar el siguiente stack moderno y estricto:

- **Lenguaje y compilación:** TypeScript (`strict: true`, sin `any`) + Vite + `vite-plugin-pwa`.
- **Interfaz y estilos:** React 19 (con carga diferida por módulo) + Tailwind CSS v4 compilado (eliminando Bootstrap 5 y todos los CDNs de runtime) + Lucide Icons (`lucide-react`, trazo uniforme `1.75px`).
- **Tipografías offline:** Paquetes locales `@fontsource/*` (Inter, IBM Plex Mono, Cinzel, Old Standard TT, Special Elite, Rye) empaquetados en WOFF2.
- **Datos, validación y seguridad:** Zod en toda frontera externa, Dexie.js sobre IndexedDB y DOMPurify para HTML enriquecido controlado.
- **Calidad y pruebas:** ESLint + `eslint-plugin-boundaries`, Vitest (+ `fake-indexeddb`, Testing Library) y Playwright E2E.

### Principio de separación y migración

- Todo el dominio reside en `src/core/` en **TypeScript puro sin dependencias de React ni del DOM**.
- La transición sigue la estrategia incremental (*Strangler Fig*): el núcleo nuevo incluye un migrador automático `v0 -> v1` que importa sin pérdida los datos previos de `localStorage` (`trh_newspaper_data`, `trh_documents_data`) y archivos `.json` exportados por versiones anteriores de *La Voz del Conejo*.

## Alternativas Consideradas

1. **Evolucionar Vanilla ES6 + Vite + JSDoc/TS:** Descartada porque el renderizado imperativo en 14 herramientas ricas en estado (matriz de facciones, línea temporal, canvas táctil, filtros reactivos) reintroduce controladores extensos, fugas de listeners y superficie manual de XSS.
2. **TypeScript + Vite + Svelte 5 / Preact:** Alternativas viables en peso de bundle, descartadas frente a React 19 por menor ecosistema directo de librerías accesibles/táctiles y menor estandarización en el entorno de desarrollo del proyecto.

## Consecuencias

- **Positivas:** Reducción de peso de red superior al 70% con chunks diferidos por módulo, funcionamiento 100% offline, escape XSS por defecto en JSX, límites de arquitectura verificados automáticamente en CI y cobertura de pruebas determinista.
- **Negativas / Trade-offs:** Se introduce paso de compilación Vite y disciplina estricta de tipos y esquemas Zod en cada módulo nuevo.
