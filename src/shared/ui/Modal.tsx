import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  readonly open: boolean;
  readonly title: string;
  readonly subtitle?: string;
  readonly size?: 'sm' | 'md' | 'lg';
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
};

export function Modal({
  open,
  title,
  subtitle,
  size = 'md',
  onClose,
  children,
  footer,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`surface-modal flex max-h-[88vh] w-full flex-col overflow-hidden rounded-md ${SIZE_CLASSES[size]}`}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--ui-border)] px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[var(--ui-text)]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[var(--ui-text-secondary)]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-slate rounded p-1.5 text-[var(--ui-text-secondary)] hover:text-[var(--ui-text)]"
            aria-label="Cerrar ventana"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--ui-border)] bg-[var(--ui-bg)]/40 px-5 py-3">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}
