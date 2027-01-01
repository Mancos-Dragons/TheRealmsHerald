import { Crown, Flower2 } from 'lucide-react';
import { formatCampaignDate, type CalendarPreset } from '@core/calendar/DateSystem';
import type { NewspaperConfig, NewspaperItem } from '@core/campaign/schemas';
import { pickLocale, type SupportedLocale } from '@core/i18n/translations';
import { SafeHtml } from '@shared/ui/SafeHtml';

interface NewspaperCanvasProps {
  readonly itemsByPage: Record<string, NewspaperItem[]>;
  readonly config: NewspaperConfig;
  readonly calendarPreset: CalendarPreset;
  readonly locale: SupportedLocale;
  readonly editionNumber: number;
  readonly editorPages: readonly number[];
  readonly selectedItemId: string | null;
  readonly onSelectItem: (item: NewspaperItem, pageNumber: number) => void;
  readonly onMoveItem: (fromPage: number, toPage: number, itemId: string) => void;
}

function renderSpecialCard(item: NewspaperItem, locale: SupportedLocale) {
  if (item.specialStyle === 'style-wanted') {
    return (
      <>
        <h2 className="headline">{pickLocale(locale, 'SE BUSCA', 'WANTED')}</h2>
        {item.image && <img src={item.image} alt={item.title} className="news-img" />}
        <h3 className="font-display mb-2 text-2xl font-bold text-[#2b0a0a]">{item.title}</h3>
        <SafeHtml text={item.body} className="news-body text-center text-lg font-semibold" />
        <div className="wanted-reward">{item.extra || 'RECOMPENSA'}</div>
      </>
    );
  }

  if (item.specialStyle === 'style-obituary') {
    return (
      <div className="flex w-full flex-col items-center">
        <Flower2 className="mb-3 h-10 w-10 text-[#2b2620]" strokeWidth={1.5} />
        <h2 className="headline">In Memoriam</h2>
        {item.image && (
          <img
            src={item.image}
            alt={item.title}
            className="news-img mb-4 h-44 w-44 rounded-full object-cover"
          />
        )}
        <h3 className="font-display mb-3 text-3xl font-bold">{item.title}</h3>
        <SafeHtml text={item.body} className="news-body max-w-[82%] text-center text-base italic" />
        {item.extra && (
          <div className="mt-8 text-sm font-bold tracking-widest uppercase">— {item.extra} —</div>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="wax-seal mb-5">
        {item.sealImage ? (
          <img src={item.sealImage} alt="Sello oficial" />
        ) : (
          <Crown className="h-9 w-9" strokeWidth={1.5} />
        )}
      </div>
      <h2 className="headline">{item.title}</h2>
      {item.image && (
        <img src={item.image} alt={item.title} className="news-img my-4 max-h-48 w-auto" />
      )}
      <SafeHtml text={item.body} className="news-body" />
      <div className="font-display mt-auto w-full pt-8 text-right text-lg font-bold">
        Fdo: {item.extra || 'La Corona'}
      </div>
    </>
  );
}

export function NewspaperCanvas({
  itemsByPage,
  config,
  calendarPreset,
  locale,
  editionNumber,
  editorPages,
  selectedItemId,
  onSelectItem,
  onMoveItem,
}: NewspaperCanvasProps) {
  const formattedDate = formatCampaignDate(config.currentDate, calendarPreset, locale);

  return (
    <div className="flex flex-col items-center gap-8">
      {editorPages.map((pageNum) => {
        const items = itemsByPage[String(pageNum)] ?? [];
        const isEmptyTrailingPage = pageNum > 1 && items.length === 0;
        const banners = items.filter((item) => item.type === 'ad' && item.size === 'banner');
        const gridItems = items.filter((item) => !(item.type === 'ad' && item.size === 'banner'));

        return (
          <section
            key={pageNum}
            data-page={pageNum}
            data-empty-page={isEmptyTrailingPage ? 'true' : undefined}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const itemId = e.dataTransfer.getData('text/trh-item-id');
              const fromPage = Number.parseInt(e.dataTransfer.getData('text/trh-from-page'), 10);
              if (itemId && Number.isFinite(fromPage)) {
                onMoveItem(fromPage, pageNum, itemId);
              }
            }}
            className={`paper-page ${config.texture} ${config.fontTheme} ${
              banners.length > 0 ? 'has-banner' : ''
            } ${isEmptyTrailingPage ? 'print-hidden opacity-65' : ''}`}
          >
            {pageNum === 1 ? (
              <header className="newspaper-header">
                <h1 className="newspaper-name">{config.name}</h1>
                {config.subtitle && <div className="newspaper-subtitle">{config.subtitle}</div>}
                <div className="newspaper-meta">
                  <span>{config.price}</span>
                  <span className="tabular-nums">Ed. {editionNumber}</span>
                  <span>{formattedDate}</span>
                </div>
              </header>
            ) : (
              <div className="newspaper-meta mb-3 opacity-75">
                <span className="tabular-nums">
                  {pickLocale(locale, `Pág. ${pageNum}`, `Page ${pageNum}`)}
                </span>
                <span>{config.name}</span>
                <span className="tabular-nums">Ed. {editionNumber}</span>
              </div>
            )}

            {isEmptyTrailingPage ? (
              <div className="print-hidden m-auto max-w-md border-2 border-dashed border-black/30 p-8 text-center">
                <p className="font-display text-lg font-bold text-[#2b2620]">
                  {pickLocale(locale, `Página ${pageNum} (vacía)`, `Page ${pageNum} (empty)`)}
                </p>
                <p className="mt-2 text-sm text-[#4a4236]">
                  {pickLocale(
                    locale,
                    'Arrastra artículos aquí o selecciona esta página en el editor para ampliarla. Las páginas vacías nunca se exportan al PDF.',
                    'Drag articles here or select this page in the editor to expand the issue. Empty pages are never exported to PDF.',
                  )}
                </p>
              </div>
            ) : (
              <div className="columns-container">
                {gridItems.map((item) => {
                  const isSelected = selectedItemId === item.id;
                  const dragProps = {
                    draggable: true,
                    onDragStart: (e: React.DragEvent<HTMLElement>) => {
                      e.dataTransfer.setData('text/trh-item-id', item.id);
                      e.dataTransfer.setData('text/trh-from-page', String(pageNum));
                    },
                    onClick: () => onSelectItem(item, pageNum),
                  };

                  if (item.type === 'special') {
                    return (
                      <article
                        key={item.id}
                        {...dragProps}
                        className={`news-item type-special ${item.specialStyle ?? 'style-wanted'} ${
                          isSelected ? 'is-selected' : ''
                        }`}
                      >
                        {renderSpecialCard(item, locale)}
                      </article>
                    );
                  }

                  if (item.type === 'ad') {
                    return (
                      <article
                        key={item.id}
                        {...dragProps}
                        className={`ad-box ${item.size} ${isSelected ? 'is-selected' : ''}`}
                      >
                        <h4>{item.title}</h4>
                        {item.image && <img src={item.image} alt={item.title} className="news-img" />}
                        <p>{item.body}</p>
                      </article>
                    );
                  }

                  return (
                    <article
                      key={item.id}
                      {...dragProps}
                      className={`news-item ${item.size} ${isSelected ? 'is-selected' : ''}`}
                    >
                      {item.title && <h3 className="headline">{item.title}</h3>}
                      {item.image && <img src={item.image} alt={item.title} className="news-img" />}
                      <SafeHtml text={item.body} className="news-body" />
                    </article>
                  );
                })}
              </div>
            )}

            {banners.map((banner) => (
              <div
                key={banner.id}
                onClick={() => onSelectItem(banner, pageNum)}
                className={`ad-banner-container cursor-pointer ${
                  selectedItemId === banner.id ? 'is-selected' : ''
                }`}
              >
                <h3>{banner.title}</h3>
                <span>{banner.body}</span>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
