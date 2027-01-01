# ADR-0002: Arquitectura Modular, EventBus Tipado y Consolidación de Herramientas

- **Estado:** Aceptado
- **Fecha:** 2027-01-01
- **Autores:** Arquitectura de Software / Mancos&Dragons

## Contexto

En la versión anterior (`v0.4.1`), [EventBus.js](../../js/core/EventBus.js) estaba importado en el orquestador sin ninguna emisión ni suscripción real, [app.js](../../js/app.js) acoplaba cada herramienta con ramas `if / else if` explícitas, los módulos no compartían concepto de campaña ni cronología, y el catálogo presentaba 18 herramientas con solapamientos funcionales (por ejemplo, carteles de *Se Busca* replicados en 3 módulos y un *Laboratorio* técnico expuesto junto a herramientas de mesa).

## Decisión

1. **Aislamiento estricto por fronteras (`eslint-plugin-boundaries`):**
   - `src/core/**` no puede importar desde `src/shared/**`, `src/modules/**` ni `src/app/**`, ni depender de React o APIs de renderizado.
   - `src/modules/<A>/**` **tiene prohibido importar** desde `src/modules/<B>/**`. Toda comunicación ocurre vía `src/core/` (EventBus, CampaignService, ActionLog).
2. **`ModuleRegistry` con carga diferida (`lazy`):**
   - Cada herramienta se registra de forma declarativa con su identificador, pilar temático (`press`, `world`, `characters`, `live`), modo operativo (`prep`, `live`, `both`), estado (`active` | `planned`) y función `loader` para `React.lazy`.
   - El orquestador nunca conoce detalles internos de los módulos.
3. **`EventBus` fuertemente tipado + `ActionLog` persistente:**
   - Catálogo cerrado `DomainEventMap` (ej. `timeline.date.advanced`, `handout.published`, `rumor.generated`, `campaign.switched`, `projection.updated`).
   - Cada callback suscrito se ejecuta en aislamiento (`try/catch`) para impedir que un módulo defectuoso interrumpa la propagación.
   - Los eventos narrativos relevantes se persisten en el `ActionLog` de la campaña activa y en un **Buzón de Redacción** compartido, permitiendo que módulos desmontados reaccionen cuando el DM los abra posteriormente.
4. **Consolidación de 18 a 14 herramientas en 4 pilares:**
   - *Imprenta y Entregables:* La Voz del Conejo, Escriba Real, Pregonero Visual, Tesoros de Leyenda.
   - *Mundo Vivo:* Crónicas del Tiempo, Círculos de Poder, Efecto Mariposa, La Voz del Pueblo.
   - *Personajes y Secretos:* Caras en la Multitud, Susurros Oscuros, Diario del Bardo.
   - *Mesa en Vivo e Improvisación:* Susurros de Taberna, Entropía y Atmósfera (fusión de *Entropía Arcana* + *Clima*), Forja de Escenas y Mapas (integra *Oráculo Mecánico*).
   - *El Laboratorio* pasa a ser un panel técnico dentro de *Ajustes de Campaña* (inspector del `EventBus`, diagnóstico de almacenamiento e importación/exportación avanzada).

## Consecuencias

- **Positivas:** Escalabilidad limpia a 14+ módulos, flujos cruzados reales sin acoplamiento directo, pruebas unitarias aisladas por módulo y una navegación clara con modo *Preparación* vs. *Mesa en Vivo*.
- **Negativas / Trade-offs:** Toda nueva interacción entre herramientas requiere definir primero su contrato de evento en `DomainEventMap` y su esquema en `CampaignSchema`.
