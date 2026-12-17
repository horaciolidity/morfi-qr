import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ocurrió un inconveniente inesperado.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string };
        if (parsed.error) {
          friendly = `Error de permisos o conexión (${parsed.operationType || 'operación'}): ${parsed.error}`;
        }
      } catch {
        // plain string message
      }

      return (
        <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#12100F] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-neutral-900 dark:text-neutral-100 mb-2">
              Algo salió mal
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-6 break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D62300] text-white text-sm font-semibold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Recargar MENU QR PRO
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
