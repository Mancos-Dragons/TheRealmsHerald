# ADR-0004: Integridad de Fichas de Personaje por Cadena de Hash (Previo/Posterior) y Registro General de Campaña

- **Estado:** Aceptado
- **Fecha:** 2027-01-01
- **Autores:** Arquitectura de Software y Seguridad / Mancos&Dragons

## Contexto

Para que el Dungeon Master pueda importar y actualizar fichas de personaje (`.sheet.json`) entre sesiones sin riesgo de sobrescribir cambios intermedios ni perder coherencia narrativa, se requiere un mecanismo verificable que detecte:

1. **Manipulación o corrupción del archivo** (integridad de contenido).
2. **Saltos o versiones desfasadas** cuando el DM olvidó cargar una actualización intermedia o alguien editó una copia obsoleta de la ficha.
3. **Sincronización unificada de campaña:** cada ficha contiene información clave (PNJs vinculados, roles, facciones, ubicaciones y relaciones) que debe alimentar el registro general de la campaña para consumo de *Susurros de Taberna*, *La Voz del Conejo* y futuras herramientas de Oleadas 2–3.

## Decisión

### 1. Cadena de Integridad SHA-256 (`previousHash → currentHash`)
- Cada ficha almacenada (`StoredCharacterSheet`) lleva un número de revisión monótono (`revision: 1, 2, ...`), el hash SHA-256 de la revisión inmediatamente anterior (`previousHash`, `null` solo en revisión 1) y el hash SHA-256 actual (`currentHash`).
- El hash se calcula sobre una serialización JSON canónica (claves ordenadas lexicográficamente) de `{ revision, previousHash, sheet }` mediante Web Crypto API (`crypto.subtle.digest('SHA-256')`).
- Para verificación humana rápida se expone un código corto derivado (`TRH-XXXX-XXXX-XXXX`), conservando siempre el digest completo de 64 caracteres hexadecimales para validación criptográfica.

### 2. Reglas de Verificación en Importación (ISO/IEC 27001)
Al importar un archivo `.sheet.json` (pasando previamente por `parseSafeJson()` con límite de tamaño y defensa anti-*Prototype Pollution* + esquema Zod estricto):
1. **Control de integridad (`currentHash`):** si el hash recalculado no coincide con `currentHash`, el archivo se rechaza como **alterado o corrupto** (`tampered`).
2. **Control de continuidad (`previousHash` y `revision`):**
   - Si el personaje ya existe en la campaña, se exige `incoming.previousHash === stored.currentHash` y `incoming.revision === stored.revision + 1` (`valid_update`).
   - Si `incoming.currentHash === stored.currentHash`, se informa que la ficha ya está actualizada (`duplicate`).
   - Si la cadena no coincide (`chain_mismatch`), se bloquea la sobrescritura automática, se muestran los códigos previo esperado y recibido, y solo se permite una reconciliación manual explícita que queda registrada en el `ActionLog` de la campaña.

### 3. Sincronización con el Registro General de Campaña (`worldEntities`)
- Toda creación o actualización aprobada de una ficha sincroniza automáticamente sus PNJs vinculados, roles, facciones, ubicaciones y relaciones hacia `campaign.worldEntities`, emite el evento tipado `character.synced` en `EventBus` y registra un asiento en `ActionLog`.
- Las notas privadas del DM (`dmNotes`) permanecen excluidas del `PlayerProjectionDTO` en Segunda Pantalla.

## Consecuencias

- **Positivas:** Prevención determinista de pérdida de actualizaciones entre sesiones, detección inmediata de archivos manipulados y una fuente única de verdad de personajes/PNJs/relaciones compartida por toda la suite.
- **Negativas / Trade-offs:** Exige que las actualizaciones externas partan del último `.sheet.json` exportado por el DM (o pasen por el flujo explícito de reconciliación manual auditada).
