import React, { type ErrorInfo, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

export interface ErrorBoundaryProps {
  children: ReactNode;
  name?: string;
}

interface BoundaryProps {
  children: ReactNode;
  name: string;
  resetKey: string;
}

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class Boundary extends React.Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    const message = error instanceof Error ? error.message : String(error || 'Unknown error');
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.name}]`, error, info);
  }

  componentDidUpdate(prevProps: BoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;

    return (
      <main
        id="main-content"
        tabIndex={-1}
        role="alert"
        className="min-h-screen bg-light-surface flex flex-col items-center justify-center p-6 text-center gap-4 focus:outline-none"
      >
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Something went wrong
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
          Please reload, or return home.
        </p>
        {import.meta.env.DEV && this.state.message ? (
          <p className="font-mono text-mono-sm text-light-error max-w-md break-words">
            {this.state.message}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
          >
            Reload
          </button>
          <Link
            to="/"
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg"
          >
            Back home
          </Link>
        </div>
      </main>
    );
  }
}

export function ErrorBoundary({ children, name = 'app' }: ErrorBoundaryProps): React.JSX.Element {
  const location = useLocation();
  const resetKey = [
    location.key ?? '',
    location.pathname,
    location.search,
    location.hash,
  ].join('|');

  return (
    <Boundary name={name} resetKey={resetKey}>
      {children}
    </Boundary>
  );
}

export default ErrorBoundary;
