export interface PlayerProjectionDTO {
  readonly id: string;
  readonly campaignId: string;
  readonly kind: 'newspaper' | 'document' | 'flyer' | 'rumor' | 'blank';
  readonly title: string;
  readonly subtitle?: string;
  readonly bodyHtml?: string;
  readonly imageUrl?: string;
  readonly themeClass?: string;
  readonly publishedAt: string;
}

export interface DomainEventMap {
  'campaign.switched': { readonly campaignId: string };
  'campaign.saved': { readonly campaignId: string; readonly sourceModule: string };
  'timeline.date.advanced': {
    readonly campaignId: string;
    readonly previousIso: string;
    readonly currentIso: string;
    readonly deltaDays: number;
  };
  'handout.published': {
    readonly campaignId: string;
    readonly sourceModule: 'newspaper' | 'documents' | 'flyers';
    readonly title: string;
    readonly summary: string;
  };
  'rumor.generated': {
    readonly campaignId: string;
    readonly rumorId: string;
    readonly town: string;
    readonly npcName: string;
    readonly text: string;
    readonly veracity: 'true' | 'half' | 'false';
  };
  'editorial.draft.queued': {
    readonly campaignId: string;
    readonly draftId: string;
    readonly sourceModule: string;
    readonly headline: string;
  };
  'projection.updated': {
    readonly campaignId: string;
    readonly payload: PlayerProjectionDTO | null;
  };
  'character.synced': {
    readonly campaignId: string;
    readonly characterId: string;
    readonly characterName: string;
    readonly templateName: string;
    readonly syncVersion: number;
    readonly securityCode: string;
    readonly mode: 'created' | 'updated' | 'imported' | 'reconciled';
  };
  'npc.updated': {
    readonly campaignId: string;
    readonly npcId: string;
    readonly npcName: string;
    readonly faction: string;
    readonly kingdom: string;
    readonly domain: string;
    readonly action: 'created' | 'updated' | 'deleted' | 'preloaded';
  };
}

export type DomainEventName = keyof DomainEventMap;

export interface EventLogRecord<K extends DomainEventName = DomainEventName> {
  readonly id: string;
  readonly event: K;
  readonly payload: DomainEventMap[K];
  readonly timestamp: string;
}

type EventHandler<K extends DomainEventName> = (payload: DomainEventMap[K]) => void;

const MAX_EVENT_HISTORY = 50;

export class TypedEventBus {
  private readonly listeners = new Map<DomainEventName, Set<EventHandler<DomainEventName>>>();
  private readonly history: EventLogRecord[] = [];
  private readonly onHandlerError?: (event: DomainEventName, error: unknown) => void;

  public constructor(onHandlerError?: (event: DomainEventName, error: unknown) => void) {
    this.onHandlerError = onHandlerError;
  }

  public on<K extends DomainEventName>(event: K, handler: EventHandler<K>): () => void {
    const existing = this.listeners.get(event) ?? new Set<EventHandler<DomainEventName>>();
    const typedHandler = handler as EventHandler<DomainEventName>;
    existing.add(typedHandler);
    this.listeners.set(event, existing);

    return () => {
      this.off(event, handler);
    };
  }

  public off<K extends DomainEventName>(event: K, handler: EventHandler<K>): void {
    const existing = this.listeners.get(event);
    if (!existing) {
      return;
    }
    existing.delete(handler as EventHandler<DomainEventName>);
  }

  public emit<K extends DomainEventName>(event: K, payload: DomainEventMap[K]): void {
    this.recordHistory(event, payload);
    const handlers = this.listeners.get(event);
    if (!handlers || handlers.size === 0) {
      return;
    }
    for (const handler of [...handlers]) {
      try {
        handler(payload);
      } catch (error) {
        if (this.onHandlerError) {
          this.onHandlerError(event, error);
        }
      }
    }
  }

  public getHistory(): readonly EventLogRecord[] {
    return [...this.history];
  }

  public clear(): void {
    this.listeners.clear();
    this.history.length = 0;
  }

  private recordHistory<K extends DomainEventName>(event: K, payload: DomainEventMap[K]): void {
    this.history.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      event,
      payload,
      timestamp: new Date().toISOString(),
    });
    if (this.history.length > MAX_EVENT_HISTORY) {
      this.history.length = MAX_EVENT_HISTORY;
    }
  }
}

export const eventBus = new TypedEventBus((event, error) => {
  console.error(`[EventBus] Error en suscriptor de "${event}":`, error);
});
