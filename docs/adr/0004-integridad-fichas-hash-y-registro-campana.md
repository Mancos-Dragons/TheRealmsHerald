# ADR-0004: Control de Fichas por Código Rotativo del DM, Plantillas Bautizadas y Directorio de PNJs

- **Estado:** Aceptado (reemplaza la propuesta inicial de hash SHA-256 de contenido)
- **Fecha:** 2027-01-01
- **Autores:** Arquitectura de Software y Seguridad / Mancos&Dragons

## Contexto

En sesiones reales de rol, el Dungeon Master necesita recibir archivos `.sheet.json` de sus jugadores y verificar dos aspectos operativos críticos antes de sobrescribir la campaña:

1. **Control de sincronización entre cargas (sin hashear el contenido):** el DM no desea un hash criptográfico del JSON completo, sino un **código de seguridad emitido y rotado por el DM** (`previousSecurityCode → currentSecurityCode`) que garantice que el jugador partió de la última ficha cargada por el DM y que no hubo modificaciones fuera de control ni saltos de versión.
2. **Fichas completas y multisistema con plantillas personalizadas bautizadas:** la ficha debe modelar atributos completos (Fuerza, Destreza, Constitución, etc. con modificadores), valores vitales, tiradas de salvación y competencias, además de permitir crear plantillas personalizadas para sistemas de rol no contemplados. Toda plantilla custom debe tener un **nombre único** para verificar compatibilidad antes de cargar cualquier archivo.
3. **Directorio dedicado de PNJs precargados:** los vínculos de un personaje no deben escribirse a mano cada vez; deben seleccionarse desde un catálogo de PNJs de campaña precargados y buscables por facción, reino, dominio, rol o nombre, gestionado en una herramienta dedicada (*Caras en la Multitud*).

## Decisión

### 1. Código de Seguridad Rotativo del DM (`TRH-XXXX-XXXX`)
- Cada ficha almacenada (`StoredCharacterSheet`) mantiene `syncVersion`, `previousSecurityCode` (código de la carga anterior, `null` en creación) y `currentSecurityCode` (código activo generado mediante `crypto.getRandomValues` con alfabeto legible sin caracteres ambiguos `0/O/1/I`).
- Al exportar un archivo `.sheet.json` (`schemaVersion: 2`), el sobre incluye `securityCode` (el código activo del DM) y `previousSecurityCode`.
- Al importar en modo **Actualizar personaje existente**, se compara `archivo.securityCode` contra `campaña.currentSecurityCode`:
  - **Coincidencia exacta (`valid_update`):** la ficha se actualiza, `previousSecurityCode` recibe el código anterior y se emite un nuevo `currentSecurityCode` para la próxima sesión.
  - **Coincidencia con código previo (`stale_code`):** alerta que el jugador envió una copia de una versión anterior y faltó sincronizar la última carga del DM.
  - **Código distinto (`code_mismatch`):** alerta de modificación externa o copia fuera de sincronización, bloqueando la sobrescritura automática y requiriendo decisión explícita auditada en `codeHistory` y `ActionLog`.

### 2. Verificación Previa de Compatibilidad y Modo Obligatorio (`new` vs `update`)
- Todo flujo de importación obliga al DM a declarar previamente:
  1. Si la carga corresponde a un **Personaje nuevo** o a **Actualizar personaje existente**.
  2. La **plantilla / sistema esperado** (bloqueada automáticamente a la plantilla del PJ destino cuando se actualiza; elegible entre oficiales `D&D 5ª Edición`, `Pathfinder 2ª Edición`, `Sistema Narrativo Universal` o cualquier plantilla custom bautizada cuando es un personaje nuevo).
- Antes de aplicar ningún cambio (y tras `parseSafeJson()` con límite de 10 MB y defensa anti-*Prototype Pollution* + esquema Zod estricto), `validateTemplateCompatibility()` comprueba coincidencia de `template.id`, `template.name` y claves de atributos/vitales esperadas. Si hay incompatibilidad (`incompatible_template`), la carga se **bloquea por completo**.

### 3. Herramienta Dedicada de PNJs (*Caras en la Multitud*) y Registro Compartido
- Se activa el módulo independiente `src/modules/npcs/` respetando el aislamiento estricto de módulos (comunicación exclusiva mediante `campaign.worldEntities` y `EventBus` con el evento `npc.updated`).
- Cada campaña nueva precarga PNJs sintéticos distribuidos por **reino, dominio, facción y ubicación**, con notas públicas proyectables y secretos privados del DM (`gmSecrets`) excluidos de `PlayerProjectionDTO`.
- *Gestor de Fichas* enlaza personajes directamente contra estos PNJs precargados usando filtros por reino, dominio, facción y búsqueda insensible a acentos.

## Consecuencias

- **Positivas:** Flujo de mesa transparente y comprensible para DMs y jugadores, protección determinista contra importaciones incompatibles de otros sistemas y reutilización inmediata de PNJs en *Gestor de Fichas*, *Susurros de Taberna* y *La Voz del Conejo*.
- **Trade-offs:** Requiere que el DM exporte o comparta el nuevo código/archivo tras cada actualización para mantener sincronizado el siguiente ciclo de sesión.
