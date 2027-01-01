import { Link2, Lock, MonitorPlay, Newspaper, Save, Trash2 } from 'lucide-react';
import type {
  NpcDisposition,
  NpcStatus,
  WorldNpcEntity,
  WorldRelationship,
} from '@core/characters/npcRegistry';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';

export interface NpcDraft {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly faction: string;
  readonly kingdom: string;
  readonly domain: string;
  readonly location: string;
  readonly disposition: NpcDisposition;
  readonly status: NpcStatus;
  readonly traits: string;
  readonly tagsText: string;
  readonly notes: string;
  readonly gmSecrets: string;
}

interface NpcDetailFormProps {
  readonly draft: NpcDraft;
  readonly isExisting: boolean;
  readonly linkedRelations: readonly WorldRelationship[];
  readonly locale: SupportedLocale;
  readonly onChange: (updater: (prev: NpcDraft) => NpcDraft) => void;
  readonly onSave: (event: React.FormEvent) => void;
  readonly onDelete: () => void;
  readonly onProjectPublic: () => void;
  readonly onSendToPress: () => void;
}

export function toNpcDraft(npc: WorldNpcEntity): NpcDraft {
  return {
    id: npc.id,
    name: npc.name,
    role: npc.role,
    faction: npc.faction,
    kingdom: npc.kingdom,
    domain: npc.domain,
    location: npc.location,
    disposition: npc.disposition,
    status: npc.status,
    traits: npc.traits,
    tagsText: npc.tags.join(', '),
    notes: npc.notes,
    gmSecrets: npc.gmSecrets,
  };
}

export function createBlankNpcDraft(): NpcDraft {
  return {
    id: `npc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    role: '',
    faction: '',
    kingdom: '',
    domain: '',
    location: '',
    disposition: 'neutral',
    status: 'alive',
    traits: '',
    tagsText: '',
    notes: '',
    gmSecrets: '',
  };
}

export function NpcDetailForm({
  draft,
  isExisting,
  linkedRelations,
  locale,
  onChange,
  onSave,
  onDelete,
  onProjectPublic,
  onSendToPress,
}: NpcDetailFormProps) {
  return (
    <form onSubmit={onSave} className="mx-auto max-w-4xl space-y-5">
      <section className="surface-raised rounded-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-3.5">
          <div>
            <span className="font-mono-tech text-[11px] tracking-wider text-[var(--ui-accent)] uppercase">
              {isExisting
                ? pickLocale(locale, 'PNJ registrado en campaña', 'Campaign NPC record')
                : pickLocale(locale, 'Nuevo PNJ de campaña', 'New campaign NPC')}
            </span>
            <h2 className="font-display text-lg font-bold text-[var(--ui-text)]">
              {draft.name.trim() || pickLocale(locale, 'Sin nombre aún', 'Unnamed NPC')}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onProjectPublic}
              className="btn-slate inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium"
            >
              <MonitorPlay className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Proyectar público', 'Project public')}
            </button>
            <button
              type="button"
              onClick={onSendToPress}
              className="btn-slate inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium"
            >
              <Newspaper className="h-3.5 w-3.5" strokeWidth={1.75} />
              {pickLocale(locale, 'Enviar a prensa', 'Send to press')}
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="npc-name" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Nombre completo *', 'Full name *')}
            </label>
            <input
              id="npc-name"
              type="text"
              required
              value={draft.name}
              onChange={(e) => onChange((p) => ({ ...p, name: e.target.value }))}
              placeholder="Ej: Capitana Valen de Oakhaven"
              className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="npc-role" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Rol / Cargo / Oficio', 'Role / Title')}
            </label>
            <input
              id="npc-role"
              type="text"
              value={draft.role}
              onChange={(e) => onChange((p) => ({ ...p, role: e.target.value }))}
              placeholder="Ej: Comandante de la Guardia, Maestra Herrera"
              className="surface-recessed w-full rounded px-3 py-2 text-sm text-[var(--ui-text)]"
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label htmlFor="npc-faction" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Facción', 'Faction')}
            </label>
            <input
              id="npc-faction"
              type="text"
              value={draft.faction}
              onChange={(e) => onChange((p) => ({ ...p, faction: e.target.value }))}
              placeholder="Ej: Guardia de Vado Verde"
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="npc-kingdom" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Reino / Nación', 'Kingdom / Nation')}
            </label>
            <input
              id="npc-kingdom"
              type="text"
              value={draft.kingdom}
              onChange={(e) => onChange((p) => ({ ...p, kingdom: e.target.value }))}
              placeholder="Ej: Reino de Valoria"
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="npc-domain" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Dominio / Provincia', 'Domain / Region')}
            </label>
            <input
              id="npc-domain"
              type="text"
              value={draft.domain}
              onChange={(e) => onChange((p) => ({ ...p, domain: e.target.value }))}
              placeholder="Ej: Marca de Vado Verde"
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label htmlFor="npc-location" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Ubicación habitual', 'Location')}
            </label>
            <input
              id="npc-location"
              type="text"
              value={draft.location}
              onChange={(e) => onChange((p) => ({ ...p, location: e.target.value }))}
              placeholder="Ej: Bastión del Puente"
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label htmlFor="npc-disp" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Actitud hacia el grupo', 'Disposition')}
            </label>
            <select
              id="npc-disp"
              value={draft.disposition}
              onChange={(e) =>
                onChange((p) => ({ ...p, disposition: e.target.value as NpcDisposition }))
              }
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            >
              <option value="ally">{pickLocale(locale, 'Aliado', 'Ally')}</option>
              <option value="neutral">{pickLocale(locale, 'Neutral', 'Neutral')}</option>
              <option value="hostile">{pickLocale(locale, 'Hostil', 'Hostile')}</option>
              <option value="unknown">{pickLocale(locale, 'Desconocida', 'Unknown')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="npc-status" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Estado', 'Status')}
            </label>
            <select
              id="npc-status"
              value={draft.status}
              onChange={(e) => onChange((p) => ({ ...p, status: e.target.value as NpcStatus }))}
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            >
              <option value="alive">{pickLocale(locale, 'Activo / Vivo', 'Alive')}</option>
              <option value="missing">{pickLocale(locale, 'Desaparecido', 'Missing')}</option>
              <option value="deceased">{pickLocale(locale, 'Fallecido', 'Deceased')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="npc-tags" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Etiquetas (separadas por coma)', 'Tags (comma separated)')}
            </label>
            <input
              id="npc-tags"
              type="text"
              value={draft.tagsText}
              onChange={(e) => onChange((p) => ({ ...p, tagsText: e.target.value }))}
              placeholder="guardia, comercio, mentor"
              className="surface-recessed w-full rounded px-2.5 py-1.5 text-xs text-[var(--ui-text)]"
            />
          </div>
        </div>

        <div className="mt-3">
          <label htmlFor="npc-traits" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
            {pickLocale(locale, 'Rasgos distintivos y manera de hablar', 'Distinctive traits & mannerisms')}
          </label>
          <input
            id="npc-traits"
            type="text"
            value={draft.traits}
            onChange={(e) => onChange((p) => ({ ...p, traits: e.target.value }))}
            placeholder="Ej: Voz pausada, anillos de sello, siempre mira las salidas."
            className="surface-recessed w-full rounded px-3 py-1.5 text-xs text-[var(--ui-text)]"
          />
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="npc-notes" className="mb-1 block text-xs text-[var(--ui-text-secondary)]">
              {pickLocale(locale, 'Información pública (proyectable)', 'Public notes (projectable)')}
            </label>
            <textarea
              id="npc-notes"
              rows={4}
              value={draft.notes}
              onChange={(e) => onChange((p) => ({ ...p, notes: e.target.value }))}
              className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
            />
          </div>
          <div>
            <label
              htmlFor="npc-secrets"
              className="mb-1 inline-flex items-center gap-1 text-xs text-[var(--ui-accent)]"
            >
              <Lock className="h-3 w-3" strokeWidth={1.75} />
              {pickLocale(locale, 'Secretos y agenda privada del DM', 'Private GM secrets & agenda')}
            </label>
            <textarea
              id="npc-secrets"
              rows={4}
              value={draft.gmSecrets}
              onChange={(e) => onChange((p) => ({ ...p, gmSecrets: e.target.value }))}
              className="surface-recessed w-full rounded px-3 py-2 text-xs text-[var(--ui-text)]"
            />
          </div>
        </div>
      </section>

      <section className="surface-raised rounded-md p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ui-text)]">
            <Link2 className="h-4 w-4 text-[var(--ui-accent)]" strokeWidth={1.75} />
            {pickLocale(locale, 'Vínculos con Personajes Jugadores (PJs)', 'Links with Player Characters')}
          </h3>
          <span className="font-mono-tech text-xs text-[var(--ui-text-muted)]">
            {linkedRelations.length}
          </span>
        </div>

        {linkedRelations.length === 0 ? (
          <p className="mt-2 text-xs text-[var(--ui-text-muted)]">
            {pickLocale(
              locale,
              'Aún ningún PJ está vinculado a este PNJ. Puedes enlazarlo desde el Gestor de Fichas buscando por reino, dominio, facción o nombre.',
              'No PC is linked to this NPC yet. Link them from Character Sheets by searching kingdom, domain, faction, or name.',
            )}
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {linkedRelations.map((rel) => (
              <div
                key={rel.id}
                className="surface-recessed rounded px-3 py-1.5 text-xs text-[var(--ui-text)]"
              >
                <span className="font-semibold">{rel.fromCharacterName}</span>
                <span className="mx-1.5 text-[var(--ui-accent)]">·</span>
                <span className="uppercase text-[11px] text-[var(--ui-text-secondary)]">
                  {rel.kind}
                </span>
                {rel.notes && (
                  <p className="mt-0.5 text-[11px] text-[var(--ui-text-muted)]">{rel.notes}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {isExisting ? (
          <button
            type="button"
            onClick={onDelete}
            className="btn-slate inline-flex items-center gap-1.5 rounded px-3 py-2 text-xs font-medium text-[var(--ui-danger)]"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            {pickLocale(locale, 'Eliminar PNJ', 'Delete NPC')}
          </button>
        ) : (
          <span />
        )}

        <button
          type="submit"
          className="btn-brass inline-flex items-center gap-2 rounded px-5 py-2.5 text-sm font-semibold"
        >
          <Save className="h-4 w-4" strokeWidth={1.75} />
          {pickLocale(locale, 'Guardar PNJ en campaña', 'Save NPC to campaign')}
        </button>
      </div>
    </form>
  );
}
