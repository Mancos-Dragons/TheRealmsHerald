# ADR-0003: Arquitectura Local-First, Hosting Gratuito ($0) y Blindaje ISO/IEC 27001

- **Estado:** Aceptado
- **Fecha:** 2027-01-01
- **Autores:** Arquitectura de Software y Seguridad / Mancos&Dragons

## Contexto

La auditoría de Fase 0 detectó riesgos de seguridad críticos (`CWE-79` XSS/CSS Injection, `CWE-522` API keys en texto plano en `localStorage`, `CWE-1321` importación JSON sin validación ni defensa contra Prototype Pollution, `CWE-829` CDNs externos sin SRI ni CSP, `CWE-200` notas del DM expuestas junto a contenido público y `CWE-400` imágenes DataURL saturando el límite síncrono de 5 MB de `localStorage`). Además, el proyecto requiere operar con costo operativo \$0 en fase inicial/beta sin caídas por políticas de pausa por inactividad.

## Decisión

### 1. Persistencia Local-First (PWA)
- Definir el puerto `StorageAdapter` en `src/core/storage/` e implementar `IndexedDBStorageAdapter` con Dexie.js.
- Almacenar múltiples campañas versionadas (`schemaVersion: 1`), historial de rumores, documentos, flyers y `ActionLog` en IndexedDB, y comprimir imágenes locales a WebP (máximo 1600 px, validando MIME y tamaño) como `Blob` antes de persistir.
- Empaquetar fuentes WOFF2 y texturas en el bundle PWA (`vite-plugin-pwa`) para garantizar operación 100% offline.

### 2. Hosting y Base de Datos Gratuitos ($0 sin pausa por inactividad)
- **Oleadas 0–3 (Frontend PWA estático):** **Cloudflare Pages** (costo \$0, tráfico estático ilimitado, previews por PR desde GitHub, cabeceras de seguridad en `public/_headers`).
- **Oleada 4 (Capacidades conectadas opcionales):** **Cloudflare Workers + D1 (SQLite) + Durable Objects** para sincronización opcional de campañas, proxy seguro de IA y salas efímeras de Segunda Pantalla remota. Sin pausa por inactividad, backups Time Travel (7 días) y escalado predecible desde \$5/mes.
- Se descartan Supabase Free (pausa automática tras 7 días sin actividad y sin backups automáticos) y Firebase Spark (bloquea Cloud Functions y Cloud Storage sin activar plan Blaze sin límite duro de gasto).

### 3. Controles de Seguridad ISO/IEC 27001 Obligatorios
- **Prevención XSS (`CWE-79`):** escape automático en JSX; cualquier formato enriquecido pasa por `sanitizeRichText()` respaldado por `DOMPurify` con lista blanca mínima (`strong`, `em`, `br`, `p`). Prohibido inyectar texto de usuario en etiquetas `<style>` o `document.write()` sin sanitización.
- **Validación estricta de fronteras (`CWE-20`, `CWE-1321`):** `parseSafeJson()` aplica límite máximo de peso (10 MB), descarta claves `__proto__`, `constructor` y `prototype`, y valida todo payload con esquemas Zod estrictos.
- **Gestión de secretos (`CWE-522`):** prohibido persistir claves API de IA en `localStorage`, IndexedDB o archivos de exportación. En modo BYOK transitorio (previo al proxy en Cloudflare Workers), las credenciales se conservan exclusivamente en memoria/`sessionStorage` con validación HTTPS obligatoria y advertencia explícita al usuario. Además, el migrador limpia claves heredadas de `localStorage['ai_config']` tras notificar al usuario.
- **CSP y cabeceras HTTP (`CWE-693`, `CWE-829`):** servidas vía `public/_headers` (`default-src 'self'`, `script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`).
- **Aislamiento de Segunda Pantalla (`CWE-200`):** separación explícita entre entidades privadas del DM y `PlayerProjectionDTO` público transmitido por `BroadcastChannel` (local offline) y, en Oleada 4, por tokens efímeros firmados de solo lectura.

## Consecuencias

- **Positivas:** Costo \$0 sostenible, latencia cero en mesa, privacidad real para las notas del DM y mitigación verificable de los vectores críticos CWE detectados en la auditoría.
- **Negativas / Trade-offs:** Al no persistir API keys de BYOK en `localStorage`, el DM deberá introducirla al abrir sesión hasta que el proxy gestionado en Cloudflare Workers esté activo en Oleada 4 (trade-off aceptado expresamente por cumplimiento ISO/IEC 27001).
