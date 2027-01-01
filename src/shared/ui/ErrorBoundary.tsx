import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  readonly children: ReactNode;
  readonly onReset?: () => void;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
  readonly errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  public static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message = error instanceof Error ? error.message : 'Error inesperado en la vista.';
    return { hasError: true, errorMessage: message };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary] Capturado error de renderizado:', error, info.componentStack);
  }

  private handleRecover = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  public override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="surface-workbench flex h-full w-full items-center justify-center p-6">
        <div className="surface-modal max-w-md rounded-md p-6 text-center">
          <AlertTriangle
            className="mx-auto mb-3 h-8 w-8 text-[var(--ui-danger)]"
            strokeWidth={1.75}
          />
          <h2 className="font-display text-lg font-bold text-[var(--ui-text)]">
            Se interceptó un error visual
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[var(--ui-text-secondary)]">
            {this.state.errorMessage}
          </p>
          <button
            type="button"
            onClick={this.handleRecover}
            className="btn-brass mt-5 inline-flex items-center gap-1.5 rounded px-4 py-2 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
            Volver al Centro de Mando
          </button>
        </div>
      </div>
    );
  }
}
