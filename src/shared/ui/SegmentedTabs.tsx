export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

interface SegmentedTabsProps<T extends string> {
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly size?: 'sm' | 'md';
  readonly ariaLabel?: string;
}

/**
 * Tactile segmented control with a smoothly gliding brass thumb indicator
 * using cubic-bezier easing for fluid mode switching.
 */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  ariaLabel,
}: SegmentedTabsProps<T>) {
  const activeIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value),
  );
  const count = Math.max(1, options.length);
  const padClass = size === 'sm' ? 'py-1 px-2.5 text-[11px]' : 'py-1.5 px-2 text-xs';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="surface-recessed relative grid rounded p-1"
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <div
        aria-hidden="true"
        className="btn-brass pointer-events-none absolute top-1 bottom-1 left-1 rounded"
        style={{
          width: `calc((100% - 8px) / ${count})`,
          transform: `translateX(${activeIndex * 100}%)`,
          transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />

      {options.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(opt.value)}
            className={`relative z-10 rounded font-semibold transition-colors duration-250 ease-out ${padClass} ${
              isSelected
                ? 'text-[var(--ui-accent-ink)]'
                : 'text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
