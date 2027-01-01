import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { Campaign, EditorialDraft } from '@core/campaign/schemas';
import type { SupportedLocale } from '@core/i18n/translations';
import type { ModuleId } from '@core/registry/ModuleCatalog';

export interface ActiveModuleSharedProps {
  readonly campaign: Campaign;
  readonly locale: SupportedLocale;
  readonly onSaveCampaign: (updated: Campaign, sourceModule: string) => Promise<void>;
  readonly onQueueDraft: (draft: Omit<EditorialDraft, 'id' | 'createdAt'>) => Promise<void>;
}

export const LAZY_MODULES: Partial<
  Record<ModuleId, LazyExoticComponent<ComponentType<ActiveModuleSharedProps>>>
> = {
  newspaper: lazy(() => import('@modules/newspaper/NewspaperModule')) as LazyExoticComponent<
    ComponentType<ActiveModuleSharedProps>
  >,
  rumors: lazy(() => import('@modules/rumors/RumorsModule')) as LazyExoticComponent<
    ComponentType<ActiveModuleSharedProps>
  >,
  documents: lazy(() => import('@modules/documents/DocumentsModule')) as LazyExoticComponent<
    ComponentType<ActiveModuleSharedProps>
  >,
  flyers: lazy(() => import('@modules/flyers/FlyersModule')) as LazyExoticComponent<
    ComponentType<ActiveModuleSharedProps>
  >,
  characters: lazy(() => import('@modules/characters/CharactersModule')) as LazyExoticComponent<
    ComponentType<ActiveModuleSharedProps>
  >,
  npcs: lazy(() => import('@modules/npcs/NpcsModule')) as LazyExoticComponent<
    ComponentType<ActiveModuleSharedProps>
  >,
};

export const LazyRulesGuidesModule = lazy(
  () => import('@modules/guides/RulesGuidesModule'),
) as LazyExoticComponent<
  ComponentType<{ readonly campaign: Campaign; readonly locale: SupportedLocale }>
>;
