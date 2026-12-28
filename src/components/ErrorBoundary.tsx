import { Component, type ReactNode } from 'react';
import { HELPLINES } from '../config';

/** A crash must never leave someone in trouble with a blank screen and no phone number. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="crash">
        <h1>This page did not open</h1>
        <p>Check your internet and try again. In an emergency, call now.</p>
        <p className="crash-actions">
          <a className="button button-danger" href={`tel:${HELPLINES.emergency}`}>
            Call {HELPLINES.emergency}
          </a>
          <button className="button button-plain" onClick={() => window.location.reload()} type="button">
            Try again
          </button>
        </p>
      </main>
    );
  }
}
