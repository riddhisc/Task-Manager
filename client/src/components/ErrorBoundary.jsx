import { Component } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

// Catches render errors so one broken component shows a friendly message instead of a blank page.
// Deliberately uses no contexts or shared components: they may be the thing that broke.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) { return { error }; }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (!this.state.error) return this.props.children;
    const compact = this.props.compact;
    return (
      <div role="alert" className={compact ? 'rounded-xl border border-danger/40 bg-danger/10 p-8 text-center' : 'flex min-h-screen items-center justify-center bg-app p-6'}>
        <div className={compact ? '' : 'max-w-md rounded-2xl border border-line bg-surface p-8 text-center shadow-pop'}>
          <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger/15 text-danger">
            <AlertTriangle aria-hidden className="h-7 w-7" />
          </span>
          <h2 className="text-xl font-extrabold text-ink">Something went wrong</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            This part of TaskMe hit an unexpected problem. Your tasks are safe. Try again, or reload the page if it keeps happening.
          </p>
          {import.meta.env.DEV && <pre className="mt-4 max-h-32 overflow-auto rounded-lg bg-app p-3 text-left text-xs text-danger">{String(this.state.error?.message || this.state.error)}</pre>}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={this.reset} className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-glow transition hover:brightness-110">
              <RefreshCw aria-hidden className="h-4 w-4" /> Try again
            </button>
            <button type="button" onClick={() => window.location.reload()} className="inline-flex h-10 items-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-ink transition hover:border-primary hover:text-primary">
              Reload page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
