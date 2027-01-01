import { eventBus, type PlayerProjectionDTO } from '@core/events/EventBus';
import { formatAndSanitizeRichText, validateSafeImageUrl } from '@core/security/securityGuards';

const CHANNEL_NAME = 'trh-player-projection-v1';
const LAST_PROJECTION_KEY = 'trh_last_player_projection';

export interface PublicProjectionInput {
  readonly campaignId: string;
  readonly kind: PlayerProjectionDTO['kind'];
  readonly title: string;
  readonly subtitle?: string;
  readonly rawBody?: string;
  readonly imageUrl?: string;
  readonly themeClass?: string;
}

export function buildSafePlayerProjection(input: PublicProjectionInput): PlayerProjectionDTO {
  return {
    id: `proj-${Date.now()}`,
    campaignId: input.campaignId,
    kind: input.kind,
    title: input.title.trim().slice(0, 240),
    subtitle: input.subtitle?.trim().slice(0, 200),
    bodyHtml: input.rawBody ? formatAndSanitizeRichText(input.rawBody) : undefined,
    imageUrl: input.imageUrl ? (validateSafeImageUrl(input.imageUrl) ?? undefined) : undefined,
    themeClass: input.themeClass,
    publishedAt: new Date().toISOString(),
  };
}

export function broadcastPlayerProjection(input: PublicProjectionInput): PlayerProjectionDTO {
  const dto = buildSafePlayerProjection(input);
  saveSnapshot(dto);
  postChannelMessage({ type: 'PROJECTION_UPDATE', payload: dto });
  eventBus.emit('projection.updated', { campaignId: dto.campaignId, payload: dto });
  return dto;
}

export function clearPlayerProjection(campaignId: string): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(LAST_PROJECTION_KEY);
  }
  postChannelMessage({ type: 'PROJECTION_CLEAR', payload: null });
  eventBus.emit('projection.updated', { campaignId, payload: null });
}

export function readLastPlayerProjection(): PlayerProjectionDTO | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  const raw = localStorage.getItem(LAST_PROJECTION_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as PlayerProjectionDTO;
  } catch {
    return null;
  }
}

export function subscribePlayerProjection(
  onUpdate: (payload: PlayerProjectionDTO | null) => void,
): () => void {
  if (typeof BroadcastChannel === 'undefined') {
    return () => undefined;
  }
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (event: MessageEvent<{ type?: string; payload?: PlayerProjectionDTO | null }>) => {
    if (event.data?.type === 'PROJECTION_UPDATE') {
      onUpdate(event.data.payload ?? null);
    } else if (event.data?.type === 'PROJECTION_CLEAR') {
      onUpdate(null);
    }
  };
  return () => {
    channel.close();
  };
}

function saveSnapshot(dto: PlayerProjectionDTO): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(LAST_PROJECTION_KEY, JSON.stringify(dto));
  }
}

function postChannelMessage(message: { type: string; payload: PlayerProjectionDTO | null }): void {
  if (typeof BroadcastChannel === 'undefined') {
    return;
  }
  const channel = new BroadcastChannel(CHANNEL_NAME);
  channel.postMessage(message);
  channel.close();
}
