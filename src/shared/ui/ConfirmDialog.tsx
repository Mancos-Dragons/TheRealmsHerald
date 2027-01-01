import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ConfirmDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly message: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly destructive?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const confirmRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onCancel]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-[var(--ui-border)] pb-2.5">
          <h3 id="confirm-dialog-title" className="text-base font-semibold text-[var(--ui-text)]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="rounded p-1 text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-elevated)] hover:text-[var(--ui-text)]"
            aria-label={cancelLabel}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
        <p className="mb-5 text-sm leading-relaxed text-[var(--ui-text-secondary)]">{message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-[var(--ui-border-strong)] px-3.5 py-1.5 text-sm text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-elevated)] hover:text-[var(--ui-text)]"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            className={
              destructive
                ? 'rounded bg-[var(--ui-danger)] px-3.5 py-1.5 text-sm font-semibold text-white hover:opacity-90'
                : 'rounded bg-[var(--ui-accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--ui-accent-ink)] hover:bg-[var(--ui-accent-hover)]'
            }
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
