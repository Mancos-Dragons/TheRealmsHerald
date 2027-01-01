import { useEffect, useState } from 'react';
import { MonitorPlay } from 'lucide-react';
import type { PlayerProjectionDTO } from '@core/events/EventBus';
import { translate, type SupportedLocale } from '@core/i18n/translations';
import {
  readLastPlayerProjection,
  subscribePlayerProjection,
} from '@shared/screen/PlayerProjectionBridge';

export function PlayerScreenView({ locale }: { readonly locale: SupportedLocale }) {
  const [projection, setProjection] = useState<PlayerProjectionDTO | null>(() =>
    readLastPlayerProjection(),
  );

  useEffect(() => {
    return subscribePlayerProjection((next) => setProjection(next));
  }, []);

  return (
    <div className="diegetic-stage flex h-screen w-screen flex-col items-center justify-center p-8 text-[var(--ui-text)]">
      <div className="fixed top-4 left-4 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)]/90 px-3 py-1.5 font-mono-tech text-[11px] text-[var(--ui-text-secondary)]">
        {translate(locale, 'screen.banner')}
      </div>

      {!projection ? (
        <div className="max-w-md border border-dashed border-[var(--ui-border-strong)] bg-[var(--ui-surface)]/80 p-10 text-center">
          <MonitorPlay className="mx-auto mb-3 h-9 w-9 text-[var(--ui-accent)]" strokeWidth={1.5} />
          <h1 className="font-display text-xl font-bold text-[var(--ui-text)]">
            {translate(locale, 'app.title')}
          </h1>
          <p className="mt-2 text-sm text-[var(--ui-text-secondary)]">
            {translate(locale, 'screen.waiting')}
          </p>
        </div>
      ) : (
        <article
          className={`max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded border border-[#cbb992] p-10 shadow-2xl ${
            projection.themeClass ?? 'texture-clean font-royal'
          }`}
          style={{ backgroundColor: '#f4e6c6', color: '#1b1815' }}
        >
          {projection.subtitle && (
            <div className="mb-2 border-b border-black/25 pb-2 font-mono-tech text-xs tracking-wider uppercase opacity-80">
              {projection.subtitle}
            </div>
          )}
          <h1 className="font-display mb-5 text-4xl font-bold">{projection.title}</h1>
          {projection.imageUrl && (
            <img
              src={projection.imageUrl}
              alt={projection.title}
              className="news-img mb-6 max-h-80 w-full object-contain"
            />
          )}
          {projection.bodyHtml && (
            <div
              className="news-body text-lg leading-relaxed"
              dangerouslySetInnerHTML={{ __html: projection.bodyHtml }}
            />
          )}
        </article>
      )}
    </div>
  );
}
