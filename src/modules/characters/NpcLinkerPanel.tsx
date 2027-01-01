import { useMemo, useState } from 'react';
import { Download, Link2, Plus, Search, Trash2 } from 'lucide-react';
import {
  extractNpcFacets,
  filterWorldNpcs,
  type RelationshipKind,
  type WorldNpcEntity,
} from '@core/characters/npcRegistry';
import type { CharacterNpcLink } from '@core/characters/sheetIntegrity';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';

export const RELATION_LABELS: Record<RelationshipKind, { es: string; en: string }> = {
  ally: { es: 'Aliado', en: 'Ally' },
  rival: { es: 'Rival', en: 'Rival' },
  mentor: { es: 'Mentor', en: 'Mentor' },
  family: { es: 'Familia', en: 'Family' },
  patron: { es: 'Patrón', en: 'Patron' },
  debt: { es: 'Deuda', en: 'Debt' },
  faction: { es: 'Facción', en: 'Faction' },
  contact: { es: 'Contacto', en: 'Contact' },
};

interface NpcLinkerPanelProps {
  readonly availableNpcs: readonly WorldNpcEntity[];
  readonly links: readonly CharacterNpcLink[];
  readonly locale: SupportedLocale;
  readonly onAddLink: (link: CharacterNpcLink) => void;
  readonly onRemoveLink: (linkId: string) => void;
  readonly onPreloadStarterNpcs: () => void;
}

export function NpcLinkerPanel({
  availableNpcs,
  links,
  locale,
  onAddLink,
  onRemoveLink,
  onPreloadStarterNpcs,
}: NpcLinkerPanelProps) {
  const [query, setQuery] = useState('');
  const [kingdom, setKingdom] = useState('all');
  const [domain, setDomain] = useState('all');
  const [faction, setFaction] = useState('all');
  const [selectedNpcId, setSelectedNpcId] = useState<string>('');
  const [relationKind, setRelationKind] = useState<RelationshipKind>('ally');
  const [notes, setNotes] = useState('');

  const facets = useMemo(() => extractNpcFacets(availableNpcs), [availableNpcs]);
  const matchingNpcs = useMemo(
    () => filterWorldNpcs(availableNpcs, { query, kingdom, domain, faction }),
    [availableNpcs, query, kingdom, domain, faction],
  );

  const selectedNpc = availableNpcs.find((n) => n.id === selectedNpcId) ?? matchingNpcs[0] ?? null;

  function handleBindSelectedNpc(): void {
    if (!selectedNpc) return;
    onAddLink({
      id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      npcId: selectedNpc.id,
      entityName: selectedNpc.name,
      role: selectedNpc.role,
      faction: selectedNpc.faction,
      kingdom: selectedNpc.kingdom,
      domain: selectedNpc.domain,
      location: selectedNpc.location,
      relationKind,
      notes: notes.trim(),
    });
    setNotes('');
  }

  return (
    <section className="surface-raised space-y-4 rounded-md p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[var(--ui-text)]">
            <Link2 className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
            {pickLocale(locale, 'Vincular con PNJs Precargados de Campaña', 'Link Preloaded Campaign NPCs')}
          </span>
          <p className="mt-0.5 text-[11px] text-[var(--ui-text-secondary)]">
            {pickLocale(
              locale,
              'Busca PNJs existentes por nombre, facción, reino o dominio. Crea nuevos en Caras en la Multitud.',
              'Search existing NPCs by name, faction, kingdom, or domain. Create new ones in Faces in the Crowd.',
            )}
          </p>
        </div>
        <span className="font-mono-tech text-xs text-[var(--ui-text-muted)]">
          {links.length} {pickLocale(locale, 'vínculos', 'links')}
        </span>
      </div>

      {availableNpcs.length === 0 ? (
        <div className="surface-recessed flex flex-wrap items-center justify-between gap-3 rounded p-4">
          <p className="text-xs text-[var(--ui-text-secondary)]">
            {pickLocale(
              locale,
              'Esta campaña aún no tiene PNJs cargados en el directorio.',
              'This campaign has no NPCs in the directory yet.',
            )}
          </p>
          <button
            type="button"
            onClick={onPreloadStarterNpcs}
            className="btn-slate inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Precargar PNJs base', 'Load starter NPCs')}
          </button>
        </div>
      ) : (
        <div className="space-y-3 rounded border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3.5">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <div className="relative md:col-span-1">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--ui-text-muted)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={pickLocale(locale, 'Nombre, rol, rasgo...', 'Name, role, trait...')}
                className="surface-recessed w-full rounded py-1.5 pr-2.5 pl-8 text-xs text-[var(--ui-text)]"
              />
            </div>

            <select
              aria-label="Filtrar PNJs por reino"
              value={kingdom}
              onChange={(e) => setKingdom(e.target.value)}
              className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            >
              <option value="all">{pickLocale(locale, 'Reino: Todos', 'Kingdom: All')}</option>
              {facets.kingdoms.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar PNJs por dominio"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            >
              <option value="all">{pickLocale(locale, 'Dominio: Todos', 'Domain: All')}</option>
              {facets.domains.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar PNJs por facción"
              value={faction}
              onChange={(e) => setFaction(e.target.value)}
              className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            >
              <option value="all">{pickLocale(locale, 'Facción: Todas', 'Faction: All')}</option>
              {facets.factions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
            <select
              aria-label="Seleccionar PNJ precargado"
              value={selectedNpc?.id ?? ''}
              onChange={(e) => setSelectedNpcId(e.target.value)}
              className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)] md:col-span-5"
            >
              {matchingNpcs.length === 0 ? (
                <option value="">
                  {pickLocale(locale, 'Sin coincidencias para estos filtros', 'No matching NPCs')}
                </option>
              ) : (
                matchingNpcs.map((npc) => (
                  <option key={npc.id} value={npc.id}>
                    {npc.name} · {[npc.role, npc.faction, npc.kingdom].filter(Boolean).join(' / ')}
                  </option>
                ))
              )}
            </select>

            <select
              aria-label="Tipo de vínculo"
              value={relationKind}
              onChange={(e) => setRelationKind(e.target.value as RelationshipKind)}
              className="surface-recessed rounded px-2 py-1.5 text-xs text-[var(--ui-text)] md:col-span-2"
            >
              {(Object.keys(RELATION_LABELS) as RelationshipKind[]).map((key) => (
                <option key={key} value={key}>
                  {RELATION_LABELS[key][locale]}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={pickLocale(locale, 'Contexto del vínculo...', 'Relationship context...')}
              className="surface-recessed rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)] md:col-span-3"
            />

            <button
              type="button"
              disabled={!selectedNpc}
              onClick={handleBindSelectedNpc}
              className="btn-slate inline-flex items-center justify-center gap-1 rounded px-3 py-1.5 text-xs font-semibold disabled:opacity-45 md:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Vincular', 'Link')}
            </button>
          </div>
        </div>
      )}

      {links.length > 0 && (
        <ul className="space-y-2">
          {links.map((link) => (
            <li
              key={link.id}
              className="surface-recessed flex items-center justify-between gap-3 rounded px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--ui-text)]">{link.entityName}</span>
                  <span className="rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-1.5 py-0.5 text-[10px] text-[var(--ui-accent)]">
                    {RELATION_LABELS[link.relationKind][locale]}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-[var(--ui-text-secondary)]">
                  {[link.role, link.faction, link.kingdom, link.domain, link.location]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {link.notes && (
                  <p className="mt-0.5 text-[11px] text-[var(--ui-text-muted)]">{link.notes}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onRemoveLink(link.id)}
                className="shrink-0 rounded p-1 text-[var(--ui-text-muted)] hover:text-[var(--ui-danger)]"
                aria-label="Quitar vínculo"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
