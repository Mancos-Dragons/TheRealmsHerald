export type ModuleId =
  | 'newspaper'
  | 'documents'
  | 'flyers'
  | 'items'
  | 'timeline'
  | 'factions'
  | 'consequences'
  | 'public_opinion'
  | 'characters'
  | 'npcs'
  | 'secrets'
  | 'summary'
  | 'rumors'
  | 'entropy_weather'
  | 'scenes_maps';

export type ModulePillar = 'press' | 'world' | 'characters' | 'live';
export type WorkspaceMode = 'prep' | 'live';
export type ModuleOperationalMode = 'prep' | 'live' | 'both';
export type ModuleStatus = 'active' | 'planned';

export interface ModuleDescriptor {
  readonly id: ModuleId;
  readonly pillar: ModulePillar;
  readonly operationalMode: ModuleOperationalMode;
  readonly status: ModuleStatus;
  readonly wave: 1 | 2 | 3 | 4;
  readonly titleKey: string;
  readonly descKey: string;
}

export const MODULE_CATALOG: readonly ModuleDescriptor[] = [
  {
    id: 'newspaper',
    pillar: 'press',
    operationalMode: 'prep',
    status: 'active',
    wave: 1,
    titleKey: 'tools.newspaper.title',
    descKey: 'tools.newspaper.desc',
  },
  {
    id: 'documents',
    pillar: 'press',
    operationalMode: 'prep',
    status: 'active',
    wave: 1,
    titleKey: 'tools.documents.title',
    descKey: 'tools.documents.desc',
  },
  {
    id: 'flyers',
    pillar: 'press',
    operationalMode: 'prep',
    status: 'active',
    wave: 1,
    titleKey: 'tools.flyers.title',
    descKey: 'tools.flyers.desc',
  },
  {
    id: 'items',
    pillar: 'press',
    operationalMode: 'both',
    status: 'planned',
    wave: 3,
    titleKey: 'tools.items.title',
    descKey: 'tools.items.desc',
  },
  {
    id: 'timeline',
    pillar: 'world',
    operationalMode: 'both',
    status: 'planned',
    wave: 2,
    titleKey: 'tools.timeline.title',
    descKey: 'tools.timeline.desc',
  },
  {
    id: 'factions',
    pillar: 'world',
    operationalMode: 'prep',
    status: 'planned',
    wave: 3,
    titleKey: 'tools.factions.title',
    descKey: 'tools.factions.desc',
  },
  {
    id: 'consequences',
    pillar: 'world',
    operationalMode: 'prep',
    status: 'planned',
    wave: 3,
    titleKey: 'tools.consequences.title',
    descKey: 'tools.consequences.desc',
  },
  {
    id: 'public_opinion',
    pillar: 'world',
    operationalMode: 'live',
    status: 'planned',
    wave: 2,
    titleKey: 'tools.public_opinion.title',
    descKey: 'tools.public_opinion.desc',
  },
  {
    id: 'characters',
    pillar: 'characters',
    operationalMode: 'both',
    status: 'active',
    wave: 1,
    titleKey: 'tools.characters.title',
    descKey: 'tools.characters.desc',
  },
  {
    id: 'npcs',
    pillar: 'characters',
    operationalMode: 'both',
    status: 'planned',
    wave: 2,
    titleKey: 'tools.npcs.title',
    descKey: 'tools.npcs.desc',
  },
  {
    id: 'secrets',
    pillar: 'characters',
    operationalMode: 'both',
    status: 'planned',
    wave: 2,
    titleKey: 'tools.secrets.title',
    descKey: 'tools.secrets.desc',
  },
  {
    id: 'summary',
    pillar: 'characters',
    operationalMode: 'prep',
    status: 'planned',
    wave: 3,
    titleKey: 'tools.summary.title',
    descKey: 'tools.summary.desc',
  },
  {
    id: 'rumors',
    pillar: 'live',
    operationalMode: 'live',
    status: 'active',
    wave: 1,
    titleKey: 'tools.rumors.title',
    descKey: 'tools.rumors.desc',
  },
  {
    id: 'entropy_weather',
    pillar: 'live',
    operationalMode: 'live',
    status: 'planned',
    wave: 3,
    titleKey: 'tools.entropy_weather.title',
    descKey: 'tools.entropy_weather.desc',
  },
  {
    id: 'scenes_maps',
    pillar: 'live',
    operationalMode: 'both',
    status: 'planned',
    wave: 4,
    titleKey: 'tools.scenes_maps.title',
    descKey: 'tools.scenes_maps.desc',
  },
];

export function getModulesForMode(mode: WorkspaceMode): readonly ModuleDescriptor[] {
  return MODULE_CATALOG.filter(
    (mod) => mod.operationalMode === 'both' || mod.operationalMode === mode,
  );
}

export function getModuleById(id: ModuleId): ModuleDescriptor | undefined {
  return MODULE_CATALOG.find((mod) => mod.id === id);
}
