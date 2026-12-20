import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Shown instead of the children after a rendering error. */
  fallback: ReactNode;
}

/** Keeps one broken part of the page from blanking the whole app. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('[medraw] rendering failed', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
