import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Si è verificato un errore imprevisto.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#070b12] px-4 text-slate-900 dark:text-[#e6edf6]">
          <div className="max-w-md w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0d1422] p-6 space-y-4">
            <div className="flex items-center gap-3 text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h1 className="text-base font-bold text-slate-900 dark:text-white">
                Qualcosa è andato storto
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              L&apos;applicazione ha riscontrato un errore temporaneo. I tuoi progressi salvati
              localmente sono al sicuro.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Ricarica pagina</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
