import type { ReactNode } from 'react';

interface ToolWorkspaceLayoutProps {
  readonly sidebarHeader: ReactNode;
  readonly sidebarBody: ReactNode;
  readonly sidebarFooter?: ReactNode;
  readonly stageToolbar?: ReactNode;
  readonly stageContent: ReactNode;
  readonly stageClassName?: string;
  readonly sidebarWidthClass?: string;
}

/**
 * Modular split layout guaranteeing the sidebar header and action footer
 * remain permanently pinned and reachable inside any viewport height (min-h-0).
 */
export function ToolWorkspaceLayout({
  sidebarHeader,
  sidebarBody,
  sidebarFooter,
  stageToolbar,
  stageContent,
  stageClassName = 'diegetic-stage',
  sidebarWidthClass = 'lg:grid-cols-[370px_minmax(0,1fr)]',
}: ToolWorkspaceLayoutProps) {
  return (
    <div
      className={`grid h-full min-h-0 grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden ${sidebarWidthClass}`}
    >
      <aside className="flex h-full min-h-0 flex-col overflow-hidden border-b border-[var(--ui-border)] bg-[var(--ui-surface)] shadow-[4px_0_16px_rgba(0,0,0,0.35)] lg:border-r lg:border-b-0">
        <div className="shrink-0 border-b border-[var(--ui-border)] bg-[var(--ui-surface-elevated)]/60">
          {sidebarHeader}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{sidebarBody}</div>
        {sidebarFooter && (
          <div className="shrink-0 border-t border-[var(--ui-border)] bg-[var(--ui-surface-elevated)]/80 shadow-[0_-4px_12px_rgba(0,0,0,0.3)]">
            {sidebarFooter}
          </div>
        )}
      </aside>

      <section className={`flex h-full min-h-0 min-w-0 flex-col overflow-hidden ${stageClassName}`}>
        {stageToolbar && (
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 shadow-sm">
            {stageToolbar}
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-auto">{stageContent}</div>
      </section>
    </div>
  );
}
